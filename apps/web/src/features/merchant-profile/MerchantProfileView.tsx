"use client";

import { useState } from "react";

import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { Container } from "@/src/components/layout/Container/Container";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import {
  addressUpdateMessage,
  getOpeningStatus,
  type MerchantStoreProfile,
  validateWeeklyHours,
} from "@/src/domain/merchant-profile";
import { useMerchantProfile } from "@/src/hooks/useMerchantProfile";
import { useUpdateMerchantProfile } from "@/src/hooks/useUpdateMerchantProfile";
import { useToast } from "@/src/providers/toast-provider";
import { uploadsRepository } from "@/src/services/uploads.repository";

import { MerchantPageHeader } from "../merchant-dashboard/MerchantPageHeader";
import { MerchantProfileTemplate } from "./MerchantProfileTemplate";

/** Thin container: seeds an editable local draft from the profile query, patches it in place as the merchant types, and saves it as one request on submit. */
export function MerchantProfileView() {
  const { profile, isLoading, isError, refetch } = useMerchantProfile();
  const updateProfile = useUpdateMerchantProfile();
  const toast = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const [hoursError, setHoursError] = useState<string | null>(null);
  // Real wall-clock time, frozen for the render (same as the dashboard's pill).
  const [now] = useState(() => new Date());

  const [draft, setDraft] = useState<MerchantStoreProfile | null>(null);
  // Seeds the editable draft the first time the profile query resolves — "adjusting state when a prop changes"
  // (react.dev), conditioned on identity so it only fires once, not an effect (avoids a cascading-render pass).
  const [seededProfile, setSeededProfile] =
    useState<MerchantStoreProfile | null>(null);
  if (profile && profile !== seededProfile) {
    setSeededProfile(profile);
    setDraft(profile);
  }

  function patchDraft(patch: Partial<MerchantStoreProfile>) {
    if (patch.weeklyHours) setHoursError(null);
    setDraft((current) => (current ? { ...current, ...patch } : current));
  }

  /** Uploads right away (the photo becomes public) — the profile itself still saves on "Enregistrer". */
  async function uploadPhoto(file: File, apply: (src: string) => void) {
    setIsUploading(true);
    try {
      apply(await uploadsRepository.uploadShopImage(file));
    } catch (error) {
      toast.show(
        error instanceof Error ? error.message : "L'envoi a échoué.",
        "error",
      );
    } finally {
      setIsUploading(false);
    }
  }

  function handleChangeCoverPhoto(file: File) {
    void uploadPhoto(file, (src) =>
      setDraft((current) =>
        current
          ? {
              ...current,
              coverPhoto: {
                src,
                alt: `Photo de couverture de ${current.storeName}`,
              },
            }
          : current,
      ),
    );
  }

  function handleAddGalleryPhoto(file: File) {
    void uploadPhoto(file, (src) =>
      setDraft((current) =>
        current
          ? {
              ...current,
              galleryPhotos: [
                ...current.galleryPhotos,
                { src, alt: `Photo de ${current.storeName}` },
              ],
            }
          : current,
      ),
    );
  }

  function handleRemoveGalleryPhoto(index: number) {
    if (!draft) return;
    patchDraft({
      galleryPhotos: draft.galleryPhotos.filter(
        (_, photoIndex) => photoIndex !== index,
      ),
    });
  }

  function handleSubmit() {
    if (!draft) return;
    const invalidHours = validateWeeklyHours(draft.weeklyHours);
    if (invalidHours) {
      setHoursError(invalidHours);
      document
        .getElementById("horaires")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    updateProfile.mutate(draft, {
      onSuccess: ({ addressUpdate }) => {
        const { message, tone } = addressUpdateMessage(addressUpdate);
        toast.show(message, tone);
      },
    });
  }

  // The header pill reads the saved hours (what customers see), not the unsaved draft.
  const openingStatus = profile
    ? getOpeningStatus(profile.weeklyHours, now)
    : null;
  const isPristine = Boolean(
    draft &&
    seededProfile &&
    JSON.stringify(draft) === JSON.stringify(seededProfile),
  );

  return (
    <Container className="flex flex-col gap-6 py-6 pb-24 md:pb-6 xl:py-8">
      <MerchantPageHeader
        title="Profil de l'épicerie"
        backHref={null}
        pill={
          openingStatus
            ? {
                label: openingStatus.isOpen
                  ? "Boutique ouverte"
                  : "Boutique fermée",
                tone: openingStatus.isOpen ? "success" : "danger",
              }
            : null
        }
      />
      <AsyncSection
        isLoading={isLoading || !draft}
        isError={isError}
        onRetry={refetch}
        skeleton={
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_304px]">
            <div className="flex flex-col gap-6">
              <Skeleton width="100%" height={288} />
              <Skeleton width="100%" height={385} />
            </div>
            <Skeleton width="100%" height={374} />
          </div>
        }
      >
        {draft && profile && (
          <MerchantProfileTemplate
            draft={draft}
            savedAddress={profile.address}
            savedNeighborhood={profile.neighborhood}
            pendingAddressChange={profile.pendingAddressChange}
            onChange={patchDraft}
            onChangeCoverPhoto={handleChangeCoverPhoto}
            onAddGalleryPhoto={handleAddGalleryPhoto}
            onRemoveGalleryPhoto={handleRemoveGalleryPhoto}
            onSubmit={handleSubmit}
            isSaving={updateProfile.isPending}
            isPristine={isPristine}
            isUploading={isUploading}
            hoursError={hoursError}
          />
        )}
      </AsyncSection>
    </Container>
  );
}
