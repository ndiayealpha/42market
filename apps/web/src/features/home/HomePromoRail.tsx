"use client";

import { Carousel } from "@/src/components/organisms/Carousel/Carousel";
import { type AutoScrollOptions, useAutoScroll } from "@/src/components/organisms/Carousel/useAutoScroll";
import { useCarousel } from "@/src/components/organisms/Carousel/useCarousel";
import type { HomePromoTileItem } from "@/src/domain/home-promos";

import { HOME_PROMO_TILE_SIZE, HomePromoTile } from "./HomePromoTile";
import { PromoTileTracker } from "./PromoTileTracker";

const NO_AUTO_SCROLL: AutoScrollOptions = { enabled: false, speedPxPerSecond: 0, pauseOnHover: true };

export interface HomePromoRailProps {
  /** Accessible name only: the Figma rail has no visible heading. */
  title: string;
  items: HomePromoTileItem[];
  loading?: boolean;
  autoScroll?: AutoScrollOptions;
  /** Admin preview: tiles are not links, and nothing is measured. */
  preview?: boolean;
  /** Uniform shrink of the whole rail (tiles, text, dots), e.g. 0.8 on phones: same look as desktop, smaller. */
  scale?: number;
}

/** Figma "Carrousel Promos": a row of 332×166 tiles 10px apart, page dots centered 8px below. */
export function HomePromoRail({ title, items, loading, autoScroll = NO_AUTO_SCROLL, preview = false, scale }: HomePromoRailProps) {
  const carousel = useCarousel();
  const { containerRef, page, pageCount, goTo } = carousel;
  const { loop, holdForManualScroll } = useAutoScroll(containerRef, autoScroll, items.length);
  // A looping rail renders every tile twice: one dot per page of the real tiles.
  const dotCount = loop ? Math.max(1, Math.round(pageCount / 2)) : pageCount;
  const activeDot = page % dotCount;
  const showDots = (loop || carousel.hasOverflow) && dotCount > 1;

  if (!loading && items.length === 0) return null;

  return (
    <section aria-label={title} className="w-full" style={scale ? { zoom: scale } : undefined}>
      {loading ? (
        <div className="flex gap-2.5 overflow-hidden" aria-hidden>
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="shrink-0 animate-pulse rounded-xl bg-mk-line/40 motion-reduce:animate-none" style={HOME_PROMO_TILE_SIZE} />
          ))}
        </div>
      ) : (
        <Carousel
          ref={containerRef}
          items={items}
          rows={1}
          rowHeights={[HOME_PROMO_TILE_SIZE.height, 0]}
          continuous={loop}
          // Every tile is a link wherever the loop has scrolled to: the copy stays clickable.
          interactiveClones
          gapClassName="gap-2.5"
          getKey={(item) => item.id}
          renderItem={(item, _index, isClone) => {
            const tile = <HomePromoTile item={item} preview={preview} clone={isClone} />;
            return preview ? tile : <PromoTileTracker promoId={item.id}>{tile}</PromoTileTracker>;
          }}
        />
      )}

      {showDots && !loading && (
        <div className="mt-2 flex items-center justify-center gap-1.5" role="group" aria-label="Pages des offres">
          {Array.from({ length: dotCount }).map((_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Page ${index + 1} sur ${dotCount}`}
              aria-current={activeDot === index ? "true" : undefined}
              onClick={() => {
                holdForManualScroll();
                goTo(index);
              }}
              className={`h-1.5 transition-all duration-200 motion-reduce:transition-none ${
                activeDot === index ? "w-5 bg-mk-cocoa" : "w-2 bg-mk-line"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
