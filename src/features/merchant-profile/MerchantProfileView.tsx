"use client";

import { useState } from "react";

import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { Container } from "@/src/components/layout/Container/Container";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import type { MerchantStoreProfile } from "@/src/domain/merchant-profile";
import { useMerchantProfile } from "@/src/hooks/useMerchantProfile";
import { useUpdateMerchantProfile } from "@/src/hooks/useUpdateMerchantProfile";
import { useToast } from "@/src/providers/toast-provider";

import { MerchantPageHeader } from "../merchant-dashboard/MerchantPageHeader";
import { MerchantProfileTemplate } from "./MerchantProfileTemplate";

/** No real upload endpoint in this mock app (same rule as `FileUpload`'s own doc comment) — "changer"/"ajouter" cycle through existing static assets instead of fabricating a working file picker. */
const PHOTO_POOL = [
  "/terroir-senegal-market.jpg",
  "/offer-riz-royal-lion.jpg",
  "/offer-attieke-frais.jpg",
  "/stock-strawberry-jam.jpg",
  "/stock-carrots.jpg",
  "/login-info-thumbnail.jpg",
  "/login-visual.jpg",
  "/promo-banner-market.jpg",
];

function nextPoolPhoto(usedSrc: string[]): string {
  const available = PHOTO_POOL.filter((src) => !usedSrc.includes(src));
  return available[0] ?? PHOTO_POOL[usedSrc.length % PHOTO_POOL.length];
}

/** Thin container: seeds an editable local draft from the profile query, patches it in place as the merchant types, and saves it as one request on submit. */
export function MerchantProfileView() {
  const { profile, isLoading, isError, refetch } = useMerchantProfile();
  const updateProfile = useUpdateMerchantProfile();
  const toast = useToast();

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

  function handleChangeCoverPhoto() {
    if (!draft) return;
    const usedSrc = [draft.coverPhoto.src ?? "", ...draft.galleryPhotos.map((photo) => photo.src ?? "")];
    const src = nextPoolPhoto(usedSrc);
    patchDraft({ coverPhoto: { src, alt: `Photo de couverture de ${draft.storeName}` } });
  }

  function handleAddGalleryPhoto() {
    if (!draft) return;
    const usedSrc = [draft.coverPhoto.src ?? "", ...draft.galleryPhotos.map((photo) => photo.src ?? "")];
    const src = nextPoolPhoto(usedSrc);
    patchDraft({ galleryPhotos: [...draft.galleryPhotos, { src, alt: `Photo de ${draft.storeName}` }] });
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
          />
        )}
      </AsyncSection>
    </Container>
  );
}
