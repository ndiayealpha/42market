"use client";

import { type ReactNode, useId } from "react";

import { HOME_STORES_PAGE_SIZE } from "@/src/domain/home-store-filters";
import type { Store } from "@/src/domain/store";
import type { StoreListingSort } from "@/src/domain/store-listing";

import { HomeStoreCard } from "./HomeStoreCard";
import { MaskIcon } from "./MaskIcon";

const SORT_LABELS: Record<StoreListingSort, string> = {
  distance: "Distance la plus courte",
  rating: "Meilleure note",
  pickup: "Retrait le plus rapide",
};

export interface HomeStoresSectionProps {
  stores: Store[];
  isLoading: boolean;
  favoriteIds: Set<string>;
  sort: StoreListingSort;
  onSortChange: (sort: StoreListingSort) => void;
  visibleCount: number;
  onShowMore: () => void;
  /** Filters narrowed the list down to nothing: offer to clear them. */
  onResetFilters?: () => void;
  /** The filter chips, between the heading and the grid. */
  toolbar?: ReactNode;
}

/** Cards loaded at once: the first row on a wide screen. */
const EAGER_CARDS = 4;

function boutiquesLabel(count: number) {
  return count === 1 ? "1 boutique" : `${count} boutiques`;
}

/** "Épiceries près de vous": heading + count chip + sort, the filter chips, a photo-card grid (3, then 4 columns), then the "Voir plus" bar. */
export function HomeStoresSection({ stores, isLoading, favoriteIds, sort, onSortChange, visibleCount, onShowMore, onResetFilters, toolbar }: HomeStoresSectionProps) {
  const sortId = useId();
  const visible = stores.slice(0, visibleCount);
  const remaining = stores.length - visible.length;

  return (
    <section id="nearby-stores" aria-labelledby={`${sortId}-title`} className="flex scroll-mt-28 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 id={`${sortId}-title`} className="font-heading text-lg leading-7 font-bold text-mk-brown">
            Épiceries près de vous
          </h2>
          {!isLoading && <span className="rounded-full bg-mk-blush px-2 py-0.5 text-[10px] leading-[15px] font-semibold text-mk-brown">{boutiquesLabel(stores.length)}</span>}
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor={sortId} className="text-[11px] leading-[16.5px] text-mk-muted">
            Classé par :
          </label>
          <span className="relative flex items-center rounded-lg border border-mk-line bg-white text-mk-brown focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-mk-brown">
            <MaskIcon src="/figma/home/store-sort.svg" size={14} className="pointer-events-none absolute right-[11px]" />
            <select
              id={sortId}
              value={sort}
              onChange={(event) => onSortChange(event.target.value as StoreListingSort)}
              className="cursor-pointer appearance-none bg-transparent py-[5px] pr-[31px] pl-[11px] text-[11px] leading-[16.5px] font-semibold outline-none"
            >
              {(Object.keys(SORT_LABELS) as StoreListingSort[]).map((value) => (
                <option key={value} value={value}>
                  {SORT_LABELS[value]}
                </option>
              ))}
            </select>
          </span>
        </div>
      </div>

      {toolbar}

      {isLoading ? (
        <div className="grid grid-cols-3 gap-x-5 gap-y-8 xl:grid-cols-4" aria-hidden>
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="flex flex-col overflow-hidden rounded-2xl shadow-[0_1px_2px_rgba(33,13,11,0.06),0_4px_14px_rgba(33,13,11,0.08)]">
              <div className="aspect-[2/1] animate-pulse bg-mk-sand motion-reduce:animate-none" />
              <div className="h-[130px]" />
            </div>
          ))}
        </div>
      ) : stores.length === 0 ? (
        <div className="flex flex-col items-start gap-2 rounded-2xl border border-mk-line/70 bg-white p-[17px] text-xs text-mk-slate">
          <p>Aucune épicerie ne correspond à ces filtres.</p>
          {onResetFilters && (
            <button type="button" onClick={onResetFilters} className="rounded-lg border border-mk-brown px-3 py-1.5 text-xs font-bold text-mk-brown">
              Effacer les filtres
            </button>
          )}
        </div>
      ) : (
        <ul className="grid grid-cols-3 gap-x-5 gap-y-8 xl:grid-cols-4">
          {visible.map((store, index) => (
            <li key={store.id}>
              <HomeStoreCard store={store} isFavorite={favoriteIds.has(store.id)} eager={index < EAGER_CARDS} />
            </li>
          ))}
        </ul>
      )}

      {!isLoading && stores.length > HOME_STORES_PAGE_SIZE && (
        <div className="mt-4 flex flex-col items-center gap-2.5">
          {remaining > 0 && (
            <button
              type="button"
              onClick={onShowMore}
              className="flex h-11 items-center gap-2 rounded-full border-2 border-mk-brown bg-white px-6 text-sm font-bold text-mk-brown transition-colors hover:bg-mk-brown hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown motion-reduce:transition-none"
            >
              Voir plus d&apos;épiceries (+{Math.min(remaining, HOME_STORES_PAGE_SIZE)})
              <MaskIcon src="/figma/home/see-more-chevron.svg" size={16} />
            </button>
          )}
          <div className="flex items-center gap-2.5">
            <div className="h-1 w-24 overflow-hidden rounded-full bg-mk-line/40" aria-hidden>
              <div className="h-full bg-mk-brown" style={{ width: `${(visible.length / stores.length) * 100}%` }} />
            </div>
            <p className="text-xs leading-4 text-mk-muted" aria-live="polite">
              {visible.length} sur {stores.length} épiceries
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
