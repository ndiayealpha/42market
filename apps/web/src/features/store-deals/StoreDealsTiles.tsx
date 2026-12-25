"use client";

import { RailArrows } from "@/src/components/organisms/Carousel/RailArrows";
import { useCarousel } from "@/src/components/organisms/Carousel/useCarousel";
import { formatPromoCountLabel, type StoreDealsSummary } from "@/src/domain/store-deals";
import { StoreInitials } from "@/src/features/new-arrivals/StoreInitials";

export interface StoreDealsTilesProps {
  stores: StoreDealsSummary[];
  /** Maps a store slug to its `StoreDealsSection`'s anchor id, further down the page. */
  getSectionAnchor: (slug: string) => string;
}

/** D2 — Figma shop tiles (initials, name, "n promos" in red), anchors to each shop's block below: one scrolling row, arrows when it overflows. */
export function StoreDealsTiles({ stores, getSectionAnchor }: StoreDealsTilesProps) {
  const { containerRef, prev, next, canPrev, canNext, hasOverflow } = useCarousel();
  return (
    <div className="flex items-center gap-2">
      <div ref={containerRef} className="-mx-4 min-w-0 flex-1 snap-x overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
        <ul role="list" aria-label="Épiceries en promotion" className="flex gap-2">
      {stores.map((store) => (
        <li key={store.slug} className="w-[200px] shrink-0 snap-start">
          <a
            href={`#${getSectionAnchor(store.slug)}`}
            className="flex h-[50px] items-center gap-2.5 border border-mk-line/70 bg-white px-2 outline-none hover:bg-mk-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
          >
            <StoreInitials names={[store.name]} tone="page" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-xs leading-4 font-bold text-mk-brown">{store.name}</span>
              <span className="text-[10px] leading-[14px] font-semibold text-mk-red">{formatPromoCountLabel(store.promoCount)}</span>
            </span>
          </a>
        </li>
      ))}
        </ul>
      </div>
      {hasOverflow && <RailArrows ariaLabel="Épiceries en promotion" onPrev={prev} onNext={next} canPrev={canPrev} canNext={canNext} className="hidden shrink-0 md:flex" />}
    </div>
  );
}
