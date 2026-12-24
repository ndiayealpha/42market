"use client";

import { useId, useState } from "react";

import { Checkbox } from "@/src/components/atoms/Checkbox/Checkbox";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { Input } from "@/src/components/atoms/Input/Input";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { Switch } from "@/src/components/atoms/Switch/Switch";
import { Textarea } from "@/src/components/atoms/Textarea/Textarea";
import { FormField } from "@/src/components/molecules/FormField/FormField";
import { PhotoPickButton } from "@/src/components/molecules/PhotoPickButton/PhotoPickButton";
import {
  buildProfileMapUrls,
  formatFullAddress,
  type DayWindow,
  type MerchantStoreAddress,
  type MerchantStoreProfile,
  type PendingAddressChange,
  WEEKDAY_LABELS,
  WEEKDAYS,
  type WeeklyHours,
} from "@/src/domain/merchant-profile";
import {
  MERCHANT_SERVICE_LABELS,
  type MerchantService,
} from "@/src/domain/merchant";
import type { ParisWeekday } from "@/src/lib/paris-time";

export interface MerchantProfileTemplateProps {
  draft: MerchantStoreProfile;
  /** The last saved address — the map geocodes it, not every keystroke of the draft. */
  savedAddress: MerchantStoreAddress;
  savedNeighborhood?: string;
  /** A move to another postal code waiting for the platform team. */
  pendingAddressChange?: PendingAddressChange | null;
  onChange: (patch: Partial<MerchantStoreProfile>) => void;
  /** Receives the picked file; the view uploads it. */
  onChangeCoverPhoto: (file: File) => void;
  onAddGalleryPhoto: (file: File) => void;
  onRemoveGalleryPhoto: (index: number) => void;
  onSubmit: () => void;
  isSaving: boolean;
  /** Nothing changed since the last save: "Enregistrer" has nothing to send. */
  isPristine?: boolean;
  /** A photo is being uploaded — saving waits for it. */
  isUploading?: boolean;
  /** First invalid day of the weekly table, shown under it. */
  hoursError?: string | null;
}

/** Same description limit as apps/api (`updateMerchantProfileSchema.slogan`). */
const PRESENTATION_MAX_LENGTH = 160;
/** Same as apps/api's `galleryPhotoUrls` max. */
const GALLERY_MAX = 12;
/** Prefill when a day is switched on with no window to copy — editable before saving, never saved on its own. */
const FALLBACK_WINDOW: DayWindow = { open: "09:00", close: "19:00" };

/** Figma-measured surfaces (PIL on frame 218-1912); the shell's `--merchant-*` vars cover the rest. */
const CARD = "border border-(--merchant-line) bg-surface p-5 sm:p-6";
const CARD_TITLE = "font-heading text-xl font-semibold text-(--merchant-ink)";
const FIELD =
  "h-[46px] border border-catalog-line-strong bg-[#faf2f1] px-[15px] focus-within:ring-2 focus-within:ring-info";
const FIELD_INPUT = "text-base text-(--merchant-ink)";
const LABEL = "text-xs font-semibold text-(--merchant-ink)";
const SOFT_BUTTON =
  "border border-catalog-line-strong bg-[#faf2f1] font-semibold text-(--merchant-ink) transition-colors hover:bg-catalog-chip disabled:opacity-50";
const PHOTO_CHIP =
  "absolute top-2.5 left-2.5 rounded-full bg-[#221412] px-2.5 py-0.5 text-xs font-medium text-white";

function DayRow({
  day,
  window,
  remembered,
  onToggle,
  onChangeWindow,
}: {
  day: ParisWeekday;
  window: DayWindow | undefined;
  remembered: DayWindow;
  onToggle: (open: boolean) => void;
  onChangeWindow: (window: DayWindow) => void;
}) {
  const label = WEEKDAY_LABELS[day];
  const shown = window ?? remembered;
  const isOpen = Boolean(window);
  const timeClass = `h-[35px] flex-1 border px-3 sm:w-[120px] sm:flex-none ${isOpen ? "border-[#e9e1e0] bg-[#faf2f1]" : "border-[#e4d6d5] bg-[#f4eceb]"}`;
  const timeInputClass = `text-sm sm:text-base ${isOpen ? "text-(--merchant-ink)" : "text-catalog-faint"}`;

  return (
    // Phones: day + switch on one line, the two times below; from `sm` one row like the Figma.
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 border-b border-catalog-line py-2.5 last:border-b-0 sm:flex">
      <span className="text-sm font-semibold text-(--merchant-ink) sm:w-24 sm:shrink-0">
        {label}
      </span>
      <span className="col-span-2 row-start-2 flex items-center gap-2 sm:col-span-1 sm:row-start-auto sm:ml-auto sm:gap-3">
        <Input
          variant="plain"
          type="time"
          aria-label={`${label} — ouverture`}
          value={shown.open}
          disabled={!isOpen}
          onChange={(event) =>
            onChangeWindow({ open: event.target.value, close: shown.close })
          }
          className={timeClass}
          inputClassName={timeInputClass}
        />
        <span className="text-sm text-catalog-text-secondary">à</span>
        <Input
          variant="plain"
          type="time"
          aria-label={`${label} — fermeture`}
          value={shown.close}
          disabled={!isOpen}
          onChange={(event) =>
            onChangeWindow({ open: shown.open, close: event.target.value })
          }
          className={timeClass}
          inputClassName={timeInputClass}
        />
      </span>
      <Switch
        tone="success"
        checked={isOpen}
        onChange={onToggle}
        aria-label={`Ouvert le ${label.toLowerCase()}`}
        className="col-start-2 row-start-1 sm:ml-[88px]"
      />
    </li>
  );
}

/** Store profile form (Figma 218-1912) — editable fields patch the local `draft` via `onChange`, saved as one request on submit (same deferred-save pattern as the anti-gaspi screen). */
export function MerchantProfileTemplate({
  draft,
  savedAddress,
  savedNeighborhood,
  pendingAddressChange = null,
  onChange,
  onChangeCoverPhoto,
  onAddGalleryPhoto,
  onRemoveGalleryPhoto,
  onSubmit,
  isSaving,
  isPristine = false,
  isUploading = false,
  hoursError = null,
}: MerchantProfileTemplateProps) {
  const presentationId = useId();
  // Windows of days switched off in this session, so switching one back on restores what it had.
  const [rememberedWindows, setRememberedWindows] = useState<WeeklyHours>({});
  const map = buildProfileMapUrls(savedAddress);
  const savedFullAddress = formatFullAddress(savedAddress);
  const canAddPhoto = draft.galleryPhotos.length < GALLERY_MAX && !isUploading;

  function rememberedFor(day: ParisWeekday): DayWindow {
    const firstOpen = WEEKDAYS.map(
      (weekday) => draft.weeklyHours[weekday],
    ).find(Boolean);
    return rememberedWindows[day] ?? firstOpen ?? FALLBACK_WINDOW;
  }

  function setDay(day: ParisWeekday, window: DayWindow | undefined) {
    const next: WeeklyHours = { ...draft.weeklyHours };
    if (window) next[day] = window;
    else delete next[day];
    onChange({ weeklyHours: next });
  }

  function toggleDay(day: ParisWeekday, open: boolean) {
    const current = draft.weeklyHours[day];
    if (!open && current)
      setRememberedWindows((memory) => ({ ...memory, [day]: current }));
    setDay(day, open ? rememberedFor(day) : undefined);
  }

  const saveLabel = isSaving
    ? "Enregistrement…"
    : "Enregistrer les modifications";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_304px] lg:items-start">
      <div className="flex min-w-0 flex-col gap-6">
        {/* Photos */}
        <section aria-labelledby="profile-photos" className={CARD}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <h2 id="profile-photos" className={CARD_TITLE}>
                Photos de la boutique
              </h2>
              <p className="text-xs text-catalog-text-secondary">
                Visibles sur votre fiche client 42 markets
              </p>
            </div>
            <PhotoPickButton
              onPick={onAddGalleryPhoto}
              disabled={!canAddPhoto}
              className={`${SOFT_BUTTON} inline-flex h-[34px] items-center gap-2 px-[15px] text-xs`}
            >
              <Icon name="upload" size={14} decorative />
              {isUploading ? "Envoi…" : "Ajouter une photo"}
            </PhotoPickButton>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="relative">
              {draft.coverPhoto.src ? (
                <ProductImage
                  src={draft.coverPhoto.src}
                  alt={draft.coverPhoto.alt}
                  aspectRatio="283/178"
                  sizes="(min-width: 640px) 283px, 100vw"
                />
              ) : (
                <div className="flex aspect-[283/178] items-center justify-center border border-dashed border-catalog-line-strong bg-[#faf2f1] text-xs text-catalog-text-secondary">
                  Aucune photo de couverture
                </div>
              )}
              <span className={PHOTO_CHIP}>Couverture</span>
              <PhotoPickButton
                onPick={onChangeCoverPhoto}
                disabled={isUploading}
                className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#221412]/85 px-3 py-1 text-xs font-medium text-white disabled:opacity-60"
              >
                <Icon name="refresh" size={12} decorative />
                {draft.coverPhoto.src ? "Changer" : "Ajouter"}
              </PhotoPickButton>
            </div>

            {draft.galleryPhotos.map((photo, index) => (
              <div key={`${photo.src}-${index}`} className="relative">
                <ProductImage
                  src={photo.src}
                  alt={photo.alt}
                  aspectRatio="283/178"
                  sizes="(min-width: 640px) 283px, 100vw"
                />
                <span className={PHOTO_CHIP}>Photo {index + 1}</span>
                <button
                  type="button"
                  onClick={() => onRemoveGalleryPhoto(index)}
                  aria-label={`Retirer la photo ${index + 1}`}
                  className="absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#221412]/85 text-white"
                >
                  <Icon name="close" size={12} decorative />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* General info */}
        <section aria-labelledby="profile-info" className={CARD}>
          <h2 id="profile-info" className={CARD_TITLE}>
            Informations générales
          </h2>
          {/* FormField's fixed 16px error slot + its 6px gap give the Figma's 16px between fields. */}
          <div className="mt-4 flex flex-col">
            <div className="grid gap-x-4 sm:grid-cols-2">
              <FormField
                label="Nom de la boutique"
                value={draft.storeName}
                onChange={(event) =>
                  onChange({ storeName: event.target.value })
                }
                variant="plain"
                className={FIELD}
                inputClassName={FIELD_INPUT}
                labelClassName={LABEL}
                autoComplete="organization"
              />
              <FormField
                label="Téléphone"
                type="tel"
                value={draft.phone}
                placeholder="04 77 00 00 00"
                onChange={(event) => onChange({ phone: event.target.value })}
                variant="plain"
                className={FIELD}
                inputClassName={FIELD_INPUT}
                labelClassName={LABEL}
                autoComplete="tel"
              />
            </div>
            {pendingAddressChange && (
              <p
                role="status"
                className="border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900"
              >
                <span className="font-semibold">
                  Changement d&apos;adresse en attente de validation :
                </span>{" "}
                {formatFullAddress(pendingAddressChange)}. L&apos;adresse
                actuelle reste affichée aux clients jusqu&apos;à la validation
                par l&apos;équipe 42 markets.
              </p>
            )}
            <FormField
              label="Adresse"
              value={draft.address.street}
              placeholder="18 Rue Gambetta"
              onChange={(event) =>
                onChange({
                  address: { ...draft.address, street: event.target.value },
                })
              }
              variant="plain"
              className={FIELD}
              inputClassName={FIELD_INPUT}
              labelClassName={LABEL}
              autoComplete="street-address"
            />
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-x-4">
              <FormField
                label="Code postal"
                inputMode="numeric"
                maxLength={5}
                value={draft.address.postalCode}
                onChange={(event) =>
                  onChange({
                    address: {
                      ...draft.address,
                      postalCode: event.target.value,
                    },
                  })
                }
                variant="plain"
                className={FIELD}
                inputClassName={FIELD_INPUT}
                labelClassName={LABEL}
                autoComplete="postal-code"
              />
              <FormField
                label="Ville"
                value={draft.address.city}
                onChange={(event) =>
                  onChange({
                    address: { ...draft.address, city: event.target.value },
                  })
                }
                variant="plain"
                className={FIELD}
                inputClassName={FIELD_INPUT}
                labelClassName={LABEL}
                autoComplete="address-level2"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={presentationId} className={LABEL}>
                  Présentation
                </label>
                <span className="text-xs text-catalog-faint">
                  {(draft.slogan ?? "").length}/{PRESENTATION_MAX_LENGTH}
                </span>
              </div>
              <Textarea
                id={presentationId}
                variant="plain"
                rows={3}
                maxLength={PRESENTATION_MAX_LENGTH}
                value={draft.slogan ?? ""}
                placeholder="Présentez votre épicerie en quelques mots"
                onChange={(event) => onChange({ slogan: event.target.value })}
                className="min-h-[94px] border border-catalog-line-strong bg-[#faf2f1] px-[15px] py-3 !text-base leading-6 !text-(--merchant-ink) focus:ring-2 focus:ring-info"
              />
            </div>
          </div>
        </section>

        {/* Opening hours */}
        <section
          id="horaires"
          aria-labelledby="profile-hours"
          className={`${CARD} scroll-mt-24`}
        >
          <div className="flex flex-col gap-0.5">
            <h2 id="profile-hours" className={CARD_TITLE}>
              Horaires d&apos;ouverture
            </h2>
            <p className="text-xs text-catalog-text-secondary">
              Modifiez librement vos heures d&apos;ouverture et de fermeture
              pour chaque jour
            </p>
          </div>
          <ul className="mt-4 flex flex-col">
            {WEEKDAYS.map((day) => (
              <DayRow
                key={day}
                day={day}
                window={draft.weeklyHours[day]}
                remembered={rememberedFor(day)}
                onToggle={(open) => toggleDay(day, open)}
                onChangeWindow={(window) => setDay(day, window)}
              />
            ))}
          </ul>
          {hoursError && (
            <p role="alert" className="mt-3 text-sm text-catalog-danger">
              {hoursError}
            </p>
          )}
        </section>
      </div>

      <aside className="flex min-w-0 flex-col gap-6">
        {/* Location */}
        <section
          aria-labelledby="profile-location"
          className={`${CARD} sm:px-[21px]`}
        >
          <h2 id="profile-location" className={CARD_TITLE}>
            Localisation
          </h2>
          <div className="mt-4 aspect-[262/178] overflow-hidden bg-catalog-chip">
            {savedFullAddress ? (
              <iframe
                src={map.embedUrl}
                title="Localisation de l'épicerie"
                className="h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            ) : (
              <div className="flex h-full items-center justify-center p-4 text-center text-xs text-catalog-text-secondary">
                Renseignez votre adresse pour afficher la carte.
              </div>
            )}
          </div>
          <p className="mt-4 text-sm font-semibold text-(--merchant-ink)">
            {[savedAddress.city, savedNeighborhood].filter(Boolean).join(" · ")}
          </p>
          <p className="mt-0.5 text-xs text-catalog-text-secondary">
            {savedFullAddress || "Adresse non renseignée"}
          </p>
          {savedFullAddress && (
            <a
              href={map.directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`${SOFT_BUTTON} mt-4 flex h-[42px] items-center justify-center gap-2 px-4 text-sm`}
            >
              <Icon name="location" size={16} decorative />
              Voir sur Google Maps
            </a>
          )}
        </section>

        <div className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-30 border-t border-(--merchant-line) bg-surface p-3 md:static md:border-0 md:bg-transparent md:p-0">
          <button
            type="button"
            onClick={onSubmit}
            disabled={isSaving || isUploading || isPristine}
            className="flex h-[42px] w-full items-center justify-center gap-2 bg-foreground px-4 text-sm font-semibold text-white transition-colors hover:bg-catalog-cta-hover disabled:opacity-60"
          >
            <Icon name="check-circle" size={16} decorative />
            {saveLabel}
          </button>
        </div>
        {/* In-store services, shown on the listing cards and filters */}
        <section aria-labelledby="profile-services" className={CARD}>
          <div className="flex flex-col gap-0.5">
            <h2 id="profile-services" className={CARD_TITLE}>
              Services en boutique
            </h2>
            <p className="text-xs text-catalog-text-secondary">
              Affichés sur votre fiche dans la liste des épiceries.
            </p>
          </div>
          <fieldset className="mt-4 flex flex-col gap-2.5">
            <legend className="sr-only">Services proposés au comptoir</legend>
            {(
              Object.entries(MERCHANT_SERVICE_LABELS) as Array<
                [MerchantService, string]
              >
            ).map(([value, label]) => (
              <label
                key={value}
                className="flex items-center gap-2 text-sm text-(--merchant-ink)"
              >
                <Checkbox
                  checked={draft.services.includes(value)}
                  onChange={() =>
                    onChange({
                      services: draft.services.includes(value)
                        ? draft.services.filter((service) => service !== value)
                        : [...draft.services, value],
                    })
                  }
                />
                {label}
              </label>
            ))}
          </fieldset>
        </section>
      </aside>
    </div>
  );
}
