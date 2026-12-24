"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import type { BadgeTone, Store } from "@/src/domain/store";
import { getStorePickupLine, isPlaceholderText, NO_OPENING_HOURS_LABEL, STORE_SERVICE_SHORT_LABELS } from "@/src/domain/store";
import { useToggleFavorite } from "@/src/hooks/useToggleFavorite";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { formatDistance, formatRating } from "@/src/lib/format";

import { Shopfront } from "./illustrations";
import { MaskIcon } from "./MaskIcon";
import { usePickupTime } from "@/src/hooks/usePickupTime";

const ICONS = "/figma/home";
/** What a shop without its own photo is given (shops mapping): replaced by the shopfront illustration. */
const BRAND_MARK = "/logo-mark.svg";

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

export interface HomeStoreCardProps {
  store: Store;
  isFavorite: boolean;
  /** First cards of the grid, visible on arrival: loaded at once rather than lazily. */
  eager?: boolean;
}

/**
 * A shop of "Épiceries près de vous", marketplace-style: a shadowed card, no
 * border and no button (the whole card is the link). The photo (or an illustrated
 * shopfront) carries the favorite, the promo and — only when closed — a
 * "Fermé" chip, greyed. Below: name and rating, one meta line (open ·
 * distance · pickup), one line of what it sells, origins and services.
 */
export function HomeStoreCard({ store, isFavorite, eager }: HomeStoreCardProps) {
  const pickupTime = usePickupTime();
  const [imageFailed, setImageFailed] = useState(false);
  const toggleFavorite = useToggleFavorite("store");
  const pill = store.promo ? PROMO_PILL[store.promo.tone] : null;
  const services = store.services ?? [];
  const origins = (store.origins ?? []).slice(0, 3);
  const description = isPlaceholderText(store.description) ? "" : store.description;
  const isOpen = store.status.kind === "open";
  const hasPhoto = !imageFailed && Boolean(store.image.src) && store.image.src !== BRAND_MARK;

  const pausedOrders = store.acceptsOrders === false;

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(33,13,11,0.06),0_4px_14px_rgba(33,13,11,0.08)] transition-shadow duration-200 hover:shadow-[0_2px_4px_rgba(33,13,11,0.08),0_12px_28px_rgba(33,13,11,0.14)] motion-reduce:transition-none">
      <div className={`relative aspect-[2/1] overflow-hidden ${hasPhoto ? "bg-mk-page" : "bg-mk-butter"}`}>
        {hasPhoto ? (
          <Image
            src={store.image.src}
            alt=""
            fill
            sizes="(min-width: 1280px) 340px, (min-width: 1024px) 31vw, 50vw"
            quality={60}
            loading={eager ? "eager" : undefined}
            className={`transition-transform duration-300 group-hover:scale-[1.04] motion-reduce:transition-none ${store.image.fit === "contain" ? "object-contain p-[10%]" : "object-cover"} ${isOpen ? "" : "grayscale-[60%]"}`}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="flex size-full items-end justify-center pt-4">
            <Shopfront className="h-[86%] w-auto transition-transform duration-300 group-hover:-translate-y-0.5 motion-reduce:transition-none" />
          </div>
        )}
        {!isOpen && (
          <span className="absolute top-2.5 left-2.5 rounded-md bg-mk-brown px-2 py-1 text-[11px] leading-[14px] font-bold text-white">
            {store.status.kind === "closed" && store.status.noHours ? NO_OPENING_HOURS_LABEL : store.status.kind === "closed" && store.status.opensAt ? `Fermé · ouvre à ${store.status.opensAt}` : "Fermé"}
          </span>
        )}
        <button
          type="button"
          aria-pressed={isFavorite}
          aria-label={isFavorite ? `Retirer ${store.name} des favoris` : `Ajouter ${store.name} aux favoris`}
          onClick={() => toggleFavorite.mutate({ itemId: store.id, isFavorite: !isFavorite })}
          className="absolute top-2.5 right-2.5 z-10 flex size-8 items-center justify-center rounded-full bg-white/95 shadow-[0_1px_3px_rgba(33,13,11,0.15)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
        >
          <MaskIcon src={`${ICONS}/store-heart${isFavorite ? "-filled" : ""}.svg`} size={16} className={isFavorite ? "text-mk-red" : "text-mk-brown"} />
        </button>
        {store.promo && pill && (
          <span className={`absolute bottom-2.5 left-2.5 flex h-[22px] rounded-md max-w-[calc(100%-20px)] items-center gap-1 px-2 ${pill.className}`}>
            {store.promo.icon ? (
              <span aria-hidden className="text-[11px] leading-none">
                {store.promo.icon}
              </span>
            ) : (
              <MaskIcon src={`${ICONS}/${pill.icon}.svg`} size={13} />
            )}
            <span className="truncate text-[11px] leading-[16.5px] font-bold">{store.promo.label}</span>
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1 px-3.5 pt-3 pb-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="min-w-0 truncate font-heading text-[17px] leading-6 font-bold text-mk-brown">
            <Link
              href={store.href}
              className="outline-none group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4 after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-mk-brown"
            >
              {store.name}
            </Link>
          </h3>
          {store.rating > 0 && (
            <span className="flex shrink-0 items-center gap-0.5 text-[13px] leading-5 font-bold text-mk-brown" aria-label={`Note ${formatRating(store.rating)} sur 5`}>
              <span aria-hidden className="text-mk-red">★</span>
              {formatRating(store.rating)}
            </span>
          )}
        </div>

        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-5 text-mk-slate">
          {isOpen && (
            <span className="flex items-center gap-1.5 rounded-full bg-[#DDF3DC] px-2 py-px text-xs font-bold text-mk-forest">
              <span aria-hidden className="size-1.5 rounded-full bg-[#22C55E]" />
              Ouvert
            </span>
          )}
          <span className="flex items-center gap-1 font-semibold text-mk-forest">
            <Icon name="location" size={14} decorative />
            {formatDistance(store.distanceMeters)}
          </span>
          <span aria-hidden>·</span>
          <span className={pausedOrders ? "font-semibold text-mk-red" : ""}>{getStorePickupLine(store, pickupTime)}</span>
        </p>

        {description && <p className="truncate text-[13px] leading-5 text-mk-muted">{description}</p>}

        {(origins.length > 0 || services.length > 0) && (
          <ul className="mt-1.5 flex flex-wrap items-center gap-1" aria-label="Origines et services">
            {origins.map((origin) => (
              <li key={origin} className="rounded-md bg-mk-sky/60 px-1.5 py-0.5 text-[11px] leading-4 font-semibold text-mk-sky-ink">
                {origin}
              </li>
            ))}
            {services.slice(0, 2).map((service) => (
              <li key={service} className="rounded-md bg-mk-page px-1.5 py-0.5 text-[11px] leading-4 font-medium text-mk-slate">
                {STORE_SERVICE_SHORT_LABELS[service]}
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
