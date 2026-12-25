"use client";

import { useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { StoreOpenBadge } from "@/src/components/atoms/StoreOpenBadge/StoreOpenBadge";
import { UserDistance } from "@/src/components/atoms/UserDistance/UserDistance";
import { clickCollectLabel } from "@/src/domain/home-store-filters";
import type { RecipeShop } from "@/src/domain/recipe";
import { getOpeningStatus, getOrdersUnavailableMessage } from "@/src/domain/store-detail";
import { useStoreDetail } from "@/src/hooks/useStoreDetail";
import { usePlatformRules } from "@/src/providers/platform-rules-provider";

export interface RecipeShopPickerProps {
  /** The shops selling at least one in-stock ingredient (never empty). */
  shops: RecipeShop[];
  selectedSlug: string;
  onSelect: (slug: string) => void;
}

/**
 * "Épicerie partenaire locale": the shop the ingredients are bought from (the
 * cabas holds one shop), its live open/closed status and the pickup promise,
 * read from the platform rules. A dropdown only when several shops sell the
 * recipe's ingredients.
 */
export function RecipeShopPicker({ shops, selectedSlug, onSelect }: RecipeShopPickerProps) {
  const rules = usePlatformRules();
  const { store } = useStoreDetail(selectedSlug);
  // Computed once: this only renders after the recipe was fetched client-side.
  const [now] = useState(() => new Date());
  const status = store ? getOpeningStatus(store.openingHours, now) : null;
  const unavailable = store ? getOrdersUnavailableMessage(store) : null;
  const selected = shops.find((shop) => shop.slug === selectedSlug) ?? shops[0];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-[0.06em] text-mk-forest uppercase">
          <Icon name="store" size={14} decorative />
          Épicerie partenaire locale
        </p>
        {status && <StoreOpenBadge isOpen={status.isOpen} label={status.label} />}
      </div>

      <div className="relative border border-mk-line/60 bg-white">
        {shops.length > 1 ? (
          <>
            <select
              aria-label="Épicerie où acheter les ingrédients"
              value={selected.slug}
              onChange={(event) => onSelect(event.target.value)}
              className="h-11 w-full appearance-none bg-transparent pr-9 pl-3 text-sm font-bold text-mk-brown"
            >
              {shops.map((shop) => (
                <option key={shop.slug} value={shop.slug}>
                  {shop.name}
                </option>
              ))}
            </select>
            <Icon name="chevron-down" size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-mk-muted" decorative />
          </>
        ) : (
          <p className="flex min-h-11 items-center px-3 text-sm font-bold text-mk-brown">{selected.name}</p>
        )}
      </div>

      {store && (
        <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-mk-muted">
          {store.address && (
            <span>
              {store.address.street}, {store.address.city}
            </span>
          )}
          <UserDistance to={store.coordinates}>{(distance) => <span>· à {distance}</span>}</UserDistance>
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-mk-muted">
        <span className="flex items-center gap-1.5">
          <Icon name="zap" size={14} decorative />
          {clickCollectLabel(rules.expressReadyMinutes, rules.pickupLeadMinutes)}
        </span>
        <span>Retrait gratuit · 0 €</span>
      </div>

      {unavailable && <p className="bg-mk-butter px-3 py-2 text-xs font-semibold text-mk-brown">{unavailable}</p>}
    </div>
  );
}
