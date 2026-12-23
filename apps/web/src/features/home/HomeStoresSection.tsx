"use client";

import { useId } from "react";

import { HOME_STORES_PAGE_SIZE } from "@/src/domain/home-store-filters";
import type { Store } from "@/src/domain/store";
import type { StoreListingSort } from "@/src/domain/store-listing";

import { HomeStoreCompactCard } from "./HomeStoreCompactCard";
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
}

function boutiquesLabel(count: number) {
  return count === 1 ? "1 boutique" : `${count} boutiques`;
}

/** Figma "Épiceries près de vous": heading + count chip + sort, a 3-column grid, then the "Voir plus" bar. */
export function HomeStoresSection({ stores, isLoading, favoriteIds, sort, onSortChange, visibleCount, onShowMore, onResetFilters }: HomeStoresSectionProps) {
  const sortId = useId();
  const visible = stores.slice(0, visibleCount);
  const remaining = stores.length - visible.length;

  return (
    <section id="nearby-stores" aria-labelledby={`${sortId}-title`} className="flex scroll-mt-28 flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 id={`${sortId}-title`} className="font-heading text-lg leading-7 font-bold text-mk-brown">
            Épiceries près de vous
          </h2>
          {!isLoading && <span className="bg-mk-blush px-2 py-0.5 text-[10px] leading-[15px] font-semibold text-mk-brown">{boutiquesLabel(stores.length)}</span>}
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor={sortId} className="text-[11px] leading-[16.5px] text-mk-muted">
            Classé par :
          </label>
          <span className="relative flex items-center border border-mk-line bg-white text-mk-brown focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-mk-brown">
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

      {isLoading ? (
        <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-3" aria-hidden>
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-[166px] animate-pulse border border-mk-line/60 bg-white motion-reduce:animate-none" />
          ))}
        </div>
      ) : stores.length === 0 ? (
        <div className="flex flex-col items-start gap-2 border border-mk-line/70 bg-white p-[17px] text-xs text-mk-slate">
          <p>Aucune épicerie ne correspond à ces filtres.</p>
          {onResetFilters && (
            <button type="button" onClick={onResetFilters} className="border border-mk-brown px-3 py-1.5 text-xs font-bold text-mk-brown">
              Effacer les filtres
            </button>
          )}
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-2.5 xl:grid-cols-3">
          {visible.map((store) => (
            <li key={store.id}>
              <HomeStoreCompactCard store={store} isFavorite={favoriteIds.has(store.id)} />
            </li>
          ))}
        </ul>
      )}

      {!isLoading && stores.length > HOME_STORES_PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-mk-line/70 bg-white p-[17px]">
          <div className="flex items-center gap-3">
            <p className="text-xs leading-4 text-mk-slate" aria-live="polite">
              Affichage de <strong className="font-bold text-mk-brown">{visible.length}</strong> sur{" "}
              <strong className="font-bold text-mk-brown">{stores.length}</strong> épiceries
            </p>
            <div className="h-1.5 w-28 overflow-hidden bg-mk-line/40" aria-hidden>
              <div className="h-full bg-mk-brown" style={{ width: `${(visible.length / stores.length) * 100}%` }} />
            </div>
          </div>
          {remaining > 0 && (
            <button
              type="button"
              onClick={onShowMore}
              className="flex h-10 items-center gap-2 border border-mk-brown px-[21px] text-xs font-bold text-mk-brown hover:bg-mk-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
            >
              Voir plus d&apos;épiceries (+{Math.min(remaining, HOME_STORES_PAGE_SIZE)})
              <MaskIcon src="/figma/home/see-more-chevron.svg" size={16} />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
