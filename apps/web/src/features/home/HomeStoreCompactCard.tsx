"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import type { BadgeTone, Store } from "@/src/domain/store";
import { isPlaceholderText, STORE_SERVICE_SHORT_LABELS } from "@/src/domain/store";
import { useToggleFavorite } from "@/src/hooks/useToggleFavorite";
import { formatDistance, formatRating } from "@/src/lib/format";

import { MaskIcon } from "./MaskIcon";

const ICONS = "/figma/home";

/** Figma promo pill variants, picked from the tone the shop chose for its promo. */
const PROMO_PILL: Record<BadgeTone, { className: string; icon: string }> = {
  danger: { className: "bg-mk-red text-white", icon: "store-promo-flame" },
  pink: { className: "bg-mk-red-soft text-mk-red-ink", icon: "store-zap" },
  orange: { className: "bg-mk-red-soft text-mk-red-ink", icon: "store-zap" },
  wine: { className: "bg-mk-red-soft text-mk-red-ink", icon: "store-zap" },
  success: { className: "bg-mk-forest text-white", icon: "store-badge-check" },
  gold: { className: "bg-mk-olive text-mk-olive-ink", icon: "store-tag" },
  cream: { className: "bg-mk-olive text-mk-olive-ink", icon: "store-tag" },
};

/** Figma "Article" card of the stores grid: 56px photo, name + rating + favorite, distance · status, description, services, pickup + promo. */
export function HomeStoreCompactCard({ store, isFavorite }: { store: Store; isFavorite: boolean }) {
  const [imageFailed, setImageFailed] = useState(false);
  const toggleFavorite = useToggleFavorite("store");
  const pill = store.promo ? PROMO_PILL[store.promo.tone] : null;
  const services = store.services ?? [];
  const description = isPlaceholderText(store.description) ? "" : store.description;

  return (
    <article className="group relative flex h-full flex-col gap-2 border border-mk-line/60 bg-white p-[11px]">
      <div className="flex items-start gap-2.5">
        <div className="relative size-14 shrink-0 overflow-hidden border border-mk-line/60 bg-mk-page">
          {imageFailed || !store.image.src ? (
            <Image src="/logo-mark.svg" alt="" fill sizes="56px" quality={60} className="object-contain p-2" />
          ) : (
            <Image
              src={store.image.src}
              alt={store.image.alt}
              fill
              sizes="56px"
              quality={60}
              className={store.image.fit === "contain" ? "object-contain p-1" : "object-cover"}
              onError={() => setImageFailed(true)}
            />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="min-w-0 truncate text-xs leading-[18px] font-bold text-mk-brown">
              <Link href={store.href} className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-mk-brown">
                {store.name}
              </Link>
            </h3>
            <div className="relative z-10 flex shrink-0 items-center gap-1.5">
              {store.rating > 0 && (
                <span className="bg-mk-butter px-1.5 py-px text-[10px] leading-[15px] font-bold text-mk-brown" aria-label={`Note ${formatRating(store.rating)} sur 5`}>
                  ★ {formatRating(store.rating)}
                </span>
              )}
              <button
                type="button"
                aria-pressed={isFavorite}
                aria-label={isFavorite ? `Retirer ${store.name} des favoris` : `Ajouter ${store.name} aux favoris`}
                onClick={() => toggleFavorite.mutate({ itemId: store.id, isFavorite: !isFavorite })}
                className="flex size-6 items-center justify-center rounded-full border border-mk-line/60 bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
              >
                <MaskIcon src={`${ICONS}/store-heart${isFavorite ? "-filled" : ""}.svg`} size={14} className={isFavorite ? "text-mk-red" : "text-mk-muted"} />
              </button>
            </div>
          </div>
          <p className="text-[10px] leading-[15px] text-mk-muted">
            {formatDistance(store.distanceMeters)} ·{" "}
            <span className={`font-semibold ${store.status.kind === "open" ? "text-mk-forest" : "text-mk-red"}`}>
              {store.status.kind === "open" ? "Ouvert" : store.status.opensAt ? `Fermé (Ouvre à ${store.status.opensAt})` : "Fermé"}
            </span>
          </p>
          {description && <p className="line-clamp-2 text-[11px] leading-[16.5px] text-mk-ink">{description}</p>}
        </div>
      </div>

      {/* Fixed height whether or not the shop declared services, so the cards of a row stay aligned. */}
      <ul className="flex h-[21px] flex-wrap gap-1 overflow-hidden" aria-label={services.length > 0 ? "Services en boutique" : undefined}>
        {services.map((service) => (
          <li key={service} className="border border-mk-line/60 bg-mk-page px-[7px] py-[3px] text-[10px] leading-[13px] font-medium text-mk-ink">
            {STORE_SERVICE_SHORT_LABELS[service]}
          </li>
        ))}
      </ul>

      <div className="mt-auto flex items-center gap-2 border-t border-mk-line/60 pt-[7px]">
        <span className="shrink-0 text-[10px] leading-[15px] font-medium text-mk-ink">
          {store.acceptsOrders === false ? "Commandes en pause" : `Retrait ${store.pickupMinutes} min`}
        </span>
        {store.promo && pill && (
          <span className={`flex h-[19px] min-w-0 items-center gap-1 px-2.5 ${pill.className}`}>
            {store.promo.icon ? (
              <span aria-hidden className="text-[11px] leading-none">
                {store.promo.icon}
              </span>
            ) : (
              <MaskIcon src={`${ICONS}/${pill.icon}.svg`} size={13} />
            )}
            <span className="truncate text-[11px] leading-[16.5px] font-bold">{store.promo.label}</span>
            <MaskIcon src={`${ICONS}/store-chevron.svg`} size={14} />
          </span>
        )}
        <MaskIcon src={`${ICONS}/store-chevron.svg`} size={14} className="ml-auto text-mk-brown transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
      </div>
    </article>
  );
}
