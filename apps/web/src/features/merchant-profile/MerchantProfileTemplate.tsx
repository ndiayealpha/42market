"use client";

import { Button } from "@/src/components/atoms/Button/Button";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { FormField } from "@/src/components/molecules/FormField/FormField";
import { PhotoPickButton } from "@/src/components/molecules/PhotoPickButton/PhotoPickButton";
import type { MerchantStoreProfile } from "@/src/domain/merchant-profile";

export interface MerchantProfileTemplateProps {
  draft: MerchantStoreProfile;
  onChange: (patch: Partial<MerchantStoreProfile>) => void;
  /** Receives the picked file; the view uploads it. */
  onChangeCoverPhoto: (file: File) => void;
  onAddGalleryPhoto: (file: File) => void;
  onRemoveGalleryPhoto: (index: number) => void;
  onSubmit: () => void;
  isSaving: boolean;
  /** A photo is being uploaded — saving waits for it. */
  isUploading?: boolean;
}

/** Store profile form — editable fields patch the local `draft` via `onChange`, saved as one request on submit (same deferred-save pattern as the anti-gaspi screen). */
export function MerchantProfileTemplate({
  draft,
  onChange,
  onChangeCoverPhoto,
  onAddGalleryPhoto,
  onRemoveGalleryPhoto,
  onSubmit,
  isSaving,
  isUploading = false,
}: MerchantProfileTemplateProps) {
  return (
    <div className="flex flex-col gap-5 pb-28 md:pb-12">
      <section>
        <h2 className="mb-2 text-sm font-bold text-foreground-strong">Photos</h2>
        <div className="relative">
          <ProductImage src={draft.coverPhoto.src} alt={draft.coverPhoto.alt} aspectRatio="16/9" sizes="(min-width: 768px) 672px, 100vw" className="rounded-xl" />
          <PhotoPickButton
            onPick={onChangeCoverPhoto}
            disabled={isUploading}
            className="absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded-full bg-foreground-strong/80 px-3 py-1.5 text-xs font-semibold text-white"
          >
            <Icon name="zoom-in" size={14} decorative />
            {isUploading ? "Envoi…" : "Changer la photo de couverture"}
          </PhotoPickButton>
        </div>

        <div className="mt-2 grid grid-cols-3 gap-2">
          {draft.galleryPhotos.map((photo, index) => (
            <div key={`${photo.src}-${index}`} className="relative">
              <ProductImage src={photo.src} alt={photo.alt} aspectRatio="1/1" sizes="150px" className="rounded-lg" />
              <button
                type="button"
                onClick={() => onRemoveGalleryPhoto(index)}
                aria-label={`Retirer la photo ${index + 1}`}
                className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-foreground-strong/80 text-white"
              >
                <Icon name="close" size={12} decorative />
              </button>
            </div>
          ))}
          <PhotoPickButton
            onPick={onAddGalleryPhoto}
            disabled={isUploading}
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-muted-foreground"
          >
            <Icon name="plus" size={18} decorative />
            <span className="text-xs font-medium">{isUploading ? "Envoi…" : "Ajouter"}</span>
          </PhotoPickButton>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-foreground-strong">
          <Icon name="store" size={16} decorative />
          Informations générales
        </h2>
        <FormField label="Nom de la boutique" value={draft.storeName} onChange={(event) => onChange({ storeName: event.target.value })} />
        <FormField label="Slogan (Optionnel)" value={draft.slogan ?? ""} onChange={(event) => onChange({ slogan: event.target.value })} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-foreground-strong">
          <Icon name="location" size={16} decorative />
          Adresse
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Ville" value={draft.address.city} onChange={(event) => onChange({ address: { ...draft.address, city: event.target.value } })} />
          <FormField
            label="Code postal"
            value={draft.address.postalCode}
            onChange={(event) => onChange({ address: { ...draft.address, postalCode: event.target.value } })}
          />
        </div>
        <FormField label="Pays" value={draft.address.country} onChange={(event) => onChange({ address: { ...draft.address, country: event.target.value } })} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-foreground-strong">
          <Icon name="clock" size={16} decorative />
          Horaires d&apos;ouverture
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <FormField
            label="Ouverture"
            type="time"
            value={draft.openingHours?.opensAt ?? ""}
            onChange={(event) => onChange({ openingHours: { closesAt: draft.openingHours?.closesAt ?? "", opensAt: event.target.value } })}
          />
          <FormField
            label="Fermeture"
            type="time"
            value={draft.openingHours?.closesAt ?? ""}
            onChange={(event) => onChange({ openingHours: { opensAt: draft.openingHours?.opensAt ?? "", closesAt: event.target.value } })}
          />
        </div>
      </section>

      <div className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-30 px-4 md:static md:px-0">
        <Button variant="primary-lg" onClick={onSubmit} disabled={isSaving || isUploading}>
          {isSaving ? "Enregistrement…" : "Enregistrer le profil"}
        </Button>
      </div>
    </div>
  );
}
