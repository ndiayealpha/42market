"use client";

import { useState } from "react";

import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { Container } from "@/src/components/layout/Container/Container";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import type { MerchantStoreProfile } from "@/src/domain/merchant-profile";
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

  const [draft, setDraft] = useState<MerchantStoreProfile | null>(null);
  // Seeds the editable draft the first time the profile query resolves — "adjusting state when a prop changes"
  // (react.dev), conditioned on identity so it only fires once, not an effect (avoids a cascading-render pass).
  const [seededProfile, setSeededProfile] = useState<MerchantStoreProfile | null>(null);
  if (profile && profile !== seededProfile) {
    setSeededProfile(profile);
    setDraft(profile);
  }

  function patchDraft(patch: Partial<MerchantStoreProfile>) {
    setDraft((current) => (current ? { ...current, ...patch } : current));
  }

  /** Uploads right away (the photo becomes public) — the profile itself still saves on "Enregistrer". */
  async function uploadPhoto(file: File, apply: (src: string) => void) {
    setIsUploading(true);
    try {
      apply(await uploadsRepository.uploadShopImage(file));
    } catch (error) {
      toast.show(error instanceof Error ? error.message : "L'envoi a échoué.", "error");
    } finally {
      setIsUploading(false);
    }
  }

  function handleChangeCoverPhoto(file: File) {
    void uploadPhoto(file, (src) => setDraft((current) => (current ? { ...current, coverPhoto: { src, alt: `Photo de couverture de ${current.storeName}` } } : current)));
  }

  function handleAddGalleryPhoto(file: File) {
    void uploadPhoto(file, (src) =>
      setDraft((current) => (current ? { ...current, galleryPhotos: [...current.galleryPhotos, { src, alt: `Photo de ${current.storeName}` }] } : current))
    );
  }

  function handleRemoveGalleryPhoto(index: number) {
    if (!draft) return;
    patchDraft({ galleryPhotos: draft.galleryPhotos.filter((_, photoIndex) => photoIndex !== index) });
  }

  function handleSubmit() {
    if (!draft) return;
    updateProfile.mutate(draft, { onSuccess: () => toast.show("Profil enregistré.", "success") });
  }

  return (
    <Container className="flex flex-col gap-4 py-2 md:max-w-2xl md:mx-auto">
      <MerchantPageHeader title="Profil épicerie" backHref={null} />
      <AsyncSection
        isLoading={isLoading || !draft}
        isError={isError}
        onRetry={refetch}
        skeleton={
          <div className="flex flex-col gap-3">
            <Skeleton width="100%" height={180} radius="xl" />
            <Skeleton width="100%" height={48} radius="lg" />
            <Skeleton width="100%" height={48} radius="lg" />
          </div>
        }
      >
        {draft && (
          <MerchantProfileTemplate
            draft={draft}
            onChange={patchDraft}
            onChangeCoverPhoto={handleChangeCoverPhoto}
            onAddGalleryPhoto={handleAddGalleryPhoto}
            onRemoveGalleryPhoto={handleRemoveGalleryPhoto}
            onSubmit={handleSubmit}
            isSaving={updateProfile.isPending}
            isUploading={isUploading}
          />
        )}
      </AsyncSection>
    </Container>
  );
}
