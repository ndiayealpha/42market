"use client";

import { RailArrows } from "@/src/components/organisms/Carousel/RailArrows";
import { useCarousel } from "@/src/components/organisms/Carousel/useCarousel";
import { formatNewArrivalCountLabel, getNewArrivalsAnchorId, type NewArrivalSection } from "@/src/domain/new-arrival";

import { StoreInitials } from "./StoreInitials";

export interface NewArrivalsStoreSelectorProps {
  sections: NewArrivalSection[];
}

/** Figma "Nouveautés par épiceries" chips: one per shop (initials, name, count), anchors to its block below — one scrolling row, arrows when it overflows. */
export function NewArrivalsStoreSelector({ sections }: NewArrivalsStoreSelectorProps) {
  const { containerRef, prev, next, canPrev, canNext, hasOverflow } = useCarousel();
  return (
    <div className="flex items-center gap-2">
      <div ref={containerRef} className="-mx-4 min-w-0 flex-1 snap-x overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
        <ul role="list" aria-label="Nouveautés par épicerie" className="flex gap-2">
      {sections.map((section) => {
        const anchorId = getNewArrivalsAnchorId(section.stores.map((store) => store.slug));
        const names = section.stores.map((store) => store.name);
        return (
          <li key={anchorId} className="w-[200px] shrink-0 snap-start">
            <a
              href={`#${anchorId}`}
              className="flex h-full items-center gap-2.5 border border-mk-line/70 bg-white p-2 outline-none hover:bg-mk-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
            >
              <StoreInitials names={names} tone="page" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-xs leading-4 font-bold text-mk-brown">{names.join(" & ")}</span>
                <span className="text-[10px] leading-[14px] font-semibold text-mk-sky-ink">{formatNewArrivalCountLabel(section.products.length)}</span>
              </span>
            </a>
          </li>
        );
      })}
        </ul>
      </div>
      {hasOverflow && <RailArrows ariaLabel="Nouveautés par épicerie" onPrev={prev} onNext={next} canPrev={canPrev} canNext={canNext} className="hidden shrink-0 md:flex" />}
    </div>
  );
}
