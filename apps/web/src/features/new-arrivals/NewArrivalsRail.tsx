"use client";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { Carousel } from "@/src/components/organisms/Carousel/Carousel";
import { useCarousel } from "@/src/components/organisms/Carousel/useCarousel";
import type { NewArrivalProduct, NewArrivalStoreRef } from "@/src/domain/new-arrival";

import { NewArrivalCard } from "./NewArrivalCard";

export interface NewArrivalsRailProps {
  products: NewArrivalProduct[];
  stores: NewArrivalStoreRef[];
  ariaLabel: string;
  /** The page's first rail: its cards in view are loaded at once. */
  eager?: boolean;
}

const ARROW =
  "absolute top-[66px] z-20 hidden size-8 -translate-y-1/2 items-center justify-center border border-mk-line bg-white text-mk-brown shadow-[0_1px_3px_rgba(33,13,11,0.12)] outline-none hover:bg-mk-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown md:flex";

/** Figma per-shop rail: 176px cards 12px apart, a square arrow on each side (over the photos) while there is more to scroll. */
export function NewArrivalsRail({ products, stores, ariaLabel, eager }: NewArrivalsRailProps) {
  const storeNameBySlug = new Map(stores.map((store) => [store.slug, store.name]));
  const { containerRef, prev, next, canPrev, canNext } = useCarousel();

  return (
    <div role="region" aria-roledescription="carousel" aria-label={ariaLabel} className="relative">
      {canPrev && (
        <button type="button" onClick={prev} aria-label={`${ariaLabel} : précédent`} className={`${ARROW} -left-3`}>
          <Icon name="chevron-left" size={16} />
        </button>
      )}
      <Carousel
        ref={containerRef}
        items={products}
        rows={1}
        rowHeights={[262, 262]}
        gapClassName="gap-3"
        getKey={(product) => product.id}
        renderItem={(product, index) => (
          <div className="h-full w-[160px] sm:w-[176px]">
            <NewArrivalCard product={product} storeName={storeNameBySlug.get(product.storeSlug) ?? stores[0]?.name ?? ""} eager={eager && index < 6} />
          </div>
        )}
      />
      {canNext && (
        <button type="button" onClick={next} aria-label={`${ariaLabel} : suivant`} className={`${ARROW} -right-3`}>
          <Icon name="chevron-right" size={16} />
        </button>
      )}
    </div>
  );
}
