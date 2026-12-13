"use client";

import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { IconButton } from "@/src/components/atoms/IconButton/IconButton";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { SectionHeader } from "@/src/components/molecules/SectionHeader/SectionHeader";

import { Carousel } from "../Carousel/Carousel";
import { type AutoScrollOptions, useAutoScroll } from "../Carousel/useAutoScroll";
import { useCarousel } from "../Carousel/useCarousel";
import { PromoCard, type PromoCardProps } from "../PromoCard/PromoCard";

export interface PromoSectionItem extends PromoCardProps {
  id: string;
}

export interface PromoSectionProps {
  kicker?: string;
  meta?: string;
  title: string;
  totalCount: number;
  seeAll: { label: string; href: string };
  items: PromoSectionItem[];
  rows?: 1 | 2;
  rowHeights?: [number, number];
  hint?: string;
  /** Shows row-sized skeletons instead of the rail. */
  loading?: boolean;
  /** Overrides the section's own horizontal padding/max-width (defaults to `px-3 sm:px-4`) — the dashboard passes the exact `mx-auto max-w-[1280px] ...` wrapper the épiceries grid below it uses, so the two blocks share the same width. */
  containerClassName?: string;
  /** Continuous looping auto-scroll (single-row rails). Omitted: manual only. */
  autoScroll?: AutoScrollOptions;
}

const NO_AUTO_SCROLL: AutoScrollOptions = { enabled: false, speedPxPerSecond: 0, pauseOnHover: true };

/**
 * SectionHeader (kicker/title + "Voir tout" + arrows) + Carousel +
 * PromoCard, wired together. Owns the one `useCarousel()` call so the
 * header's arrows, the rail, and the footer's dots/hint all agree on
 * the same scroll state.
 */
export function PromoSection({
  kicker,
  meta,
  title,
  totalCount,
  seeAll,
  items,
  rows = 2,
  rowHeights = [230, 220],
  hint,
  loading,
  containerClassName,
  autoScroll = NO_AUTO_SCROLL,
}: PromoSectionProps) {
  const carousel = useCarousel();
  const { containerRef, page, pageCount, goTo } = carousel;
  const { loop, holdForManualScroll } = useAutoScroll(containerRef, autoScroll, items.length);
  // A looping rail has no ends: both arrows always work, and page dots would be meaningless.
  const hasOverflow = loop || carousel.hasOverflow;
  const canPrev = loop || carousel.canPrev;
  const canNext = loop || carousel.canNext;
  const prev = () => {
    holdForManualScroll();
    carousel.prev();
  };
  const next = () => {
    holdForManualScroll();
    carousel.next();
  };

  if (!loading && items.length === 0) return null;

  return (
    <section aria-label={title} className={`w-full py-8 ${containerClassName ?? "px-3 sm:px-4"}`}>
      <SectionHeader
        kicker={kicker}
        live
        meta={meta}
        title={title}
        actions={
          <>
            <ButtonLink href={seeAll.href} variant="soft" icon={<Icon name="arrow-right" size={16} />}>
              {totalCount > 0 ? `${seeAll.label} (${totalCount})` : seeAll.label}
            </ButtonLink>
            {hasOverflow && (
              <div className="hidden items-center gap-2 md:flex">
                <IconButton
                  icon="chevron-left"
                  size="md"
                  bg="var(--color-surface-subtle)"
                  fg="var(--color-foreground-strong)"
                  ariaLabel="Offres précédentes"
                  onClick={prev}
                  disabled={!canPrev}
                />
                <IconButton
                  icon="chevron-right"
                  size="md"
                  bg="var(--color-surface-subtle)"
                  fg="var(--color-foreground-strong)"
                  ariaLabel="Offres suivantes"
                  onClick={next}
                  disabled={!canNext}
                />
              </div>
            )}
          </>
        }
      />

      <div className="mt-7">
        {loading ? (
          <div className="flex gap-2" aria-hidden>
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} height={230} radius="2xl" className="w-[85vw] max-w-[400px] shrink-0 md:w-[480px]" />
            ))}
          </div>
        ) : (
          <Carousel
            ref={containerRef}
            items={items}
            rows={rows}
            rowHeights={rowHeights}
            continuous={loop}
            getKey={(item) => item.id}
            renderItem={(item) => <PromoCard {...item} />}
          />
        )}
      </div>

      {hasOverflow && !loading && (
        <div className="mt-9 flex items-center justify-between gap-4">
          {hint && (
            <p className="hidden items-center gap-2 text-xs text-ink-muted md:flex">
              <Icon name="swipe" size={16} decorative />
              {hint}
            </p>
          )}
          {!loop && (
          <div className={`flex items-center gap-1.5 mx-auto ${hint ? "md:mx-0" : ""}`} role="tablist" aria-label="Pages de la liste d'offres">
            {Array.from({ length: pageCount }).map((_, index) => (
              <button
                key={index}
                type="button"
                aria-label={`Page ${index + 1} sur ${pageCount}`}
                aria-current={page === index ? "true" : undefined}
                onClick={() => goTo(index)}
                className={`h-2 rounded-full transition-all duration-200 motion-reduce:transition-none ${
                  page === index ? "w-6 bg-foreground-strong" : "w-2 bg-dot-idle"
                }`}
              />
            ))}
          </div>
          )}
        </div>
      )}
    </section>
  );
}
