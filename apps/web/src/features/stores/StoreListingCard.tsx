"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import type { BadgeTone, Store } from "@/src/domain/store";
import { getStatusToneClass, getStorePickupLine, isPlaceholderText, NO_OPENING_HOURS_LABEL } from "@/src/domain/store";
import { MaskIcon } from "@/src/features/home/MaskIcon";
import { useToggleFavorite } from "@/src/hooks/useToggleFavorite";
import { formatDistance, formatRating } from "@/src/lib/format";
import { usePickupTime } from "@/src/hooks/usePickupTime";

const ICONS = "/figma/home";

/** Figma promo pill variants, picked from the tone the shop chose for its promo. */
const PROMO_PILL: Record<BadgeTone, { className: string; icon: string }> = {
  danger: { className: "bg-mk-red text-white", icon: "store-promo-flame" },
  pink: { className: "bg-mk-red-soft text-mk-red-ink", icon: "store-zap" },
  orange: { className: "bg-mk-red-soft text-mk-red-ink", icon: "store-zap" },
  wine: { className: "bg-mk-red-soft text-mk-red-ink", icon: "store-zap" },
  success: { className: "bg-mk-forest text-white", icon: "store-badge-check" },
  gold: { className: "bg-mk-butter text-mk-brown", icon: "store-sparkles" },
  cream: { className: "bg-mk-olive text-mk-olive-ink", icon: "store-tag" },
};

export interface StoreListingCardProps {
  store: Store;
  isFavorite: boolean;
  eager?: boolean;
}

/**
 * Figma card of "Toutes les épiceries": square photo, name + real rating
 * (only when the shop has reviews), distance · status, description, then the
 * pickup delay and the shop's own promo (only when it runs one).
 */
export function StoreListingCard({ store, isFavorite, eager = false }: StoreListingCardProps) {
  const pickupTime = usePickupTime();
  const [imageFailed, setImageFailed] = useState(false);
  const toggleFavorite = useToggleFavorite("store");
  const pill = store.promo ? PROMO_PILL[store.promo.tone] : null;
  const description = isPlaceholderText(store.description) ? "" : store.description;

  return (
    <article className="group relative flex h-full flex-col border border-mk-line/70 bg-white p-4 transition-colors hover:border-mk-line">
      <div className="flex flex-1 items-start gap-3.5">
        <div className="relative size-[76px] shrink-0 overflow-hidden border border-mk-line/60 bg-mk-page">
          {imageFailed || !store.image.src ? (
            <Image src="/logo-mark.svg" alt="" fill sizes="76px" quality={60} className="object-contain p-3" />
          ) : (
            <Image
              src={store.image.src}
              alt={store.image.alt}
              fill
              sizes="76px"
              quality={60}
              priority={eager}
              className={store.image.fit === "contain" ? "object-contain p-1" : "object-cover"}
              onError={() => setImageFailed(true)}
            />
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 truncate font-heading text-base leading-6 font-bold text-mk-brown">
              <Link
                href={store.href}
                className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-mk-brown"
              >
                {store.name}
              </Link>
            </h2>
            <div className="relative z-10 flex shrink-0 items-center gap-1.5">
              {store.rating > 0 && (
                <span className="bg-mk-butter px-1.5 py-0.5 text-[11px] leading-4 font-bold text-mk-brown" aria-label={`Note ${formatRating(store.rating)} sur 5`}>
                  ★ {formatRating(store.rating)}
                </span>
              )}
              <button
                type="button"
                aria-pressed={isFavorite}
                aria-label={isFavorite ? `Retirer ${store.name} des favoris` : `Ajouter ${store.name} aux favoris`}
                onClick={() => toggleFavorite.mutate({ itemId: store.id, isFavorite: !isFavorite })}
                className="flex size-7 items-center justify-center rounded-full border border-mk-line/60 bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
              >
                <MaskIcon src={`${ICONS}/store-heart${isFavorite ? "-filled" : ""}.svg`} size={15} className={isFavorite ? "text-mk-red" : "text-mk-muted"} />
              </button>
            </div>
          </div>

          <p className="flex items-center gap-1.5 text-[11px] leading-4 text-mk-muted">
            <MaskIcon src={`${ICONS}/header-location.svg`} size={13} className="shrink-0" />
            <span>{formatDistance(store.distanceMeters)}</span>
            <span aria-hidden>•</span>
            <span className={`font-semibold ${getStatusToneClass(store.status)}`}>
              {store.status.kind === "open" ? "Ouvert" : store.status.noHours ? NO_OPENING_HOURS_LABEL : store.status.opensAt ? `Fermé · ouvre à ${store.status.opensAt}` : "Fermé"}
            </span>
          </p>

          {description && <p className="line-clamp-2 text-xs leading-[18px] text-mk-ink">{description}</p>}
        </div>
      </div>

      <div className="mt-4 flex min-h-[38px] items-center justify-between gap-2 border-t border-mk-line/60 pt-3">
        <span className="flex shrink-0 items-center gap-1.5 text-[11px] leading-4 text-mk-ink">
          <MaskIcon src={`${ICONS}/header-basket.svg`} size={13} className="text-mk-brown" />
          {getStorePickupLine(store, pickupTime)}
        </span>
        {store.promo && pill && (
          <span className={`flex h-[22px] min-w-0 items-center gap-1.5 px-2.5 ${pill.className}`}>
            {store.promo.icon ? (
              <span aria-hidden className="text-[11px] leading-none">
                {store.promo.icon}
              </span>
            ) : (
              <MaskIcon src={`${ICONS}/${pill.icon}.svg`} size={13} />
            )}
            <span className="truncate text-[11px] leading-4 font-bold">{store.promo.label}</span>
            <MaskIcon src={`${ICONS}/store-chevron.svg`} size={13} />
          </span>
        )}
      </div>
    </article>
  );
}
