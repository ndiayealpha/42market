"use client";

import {
  useRef,
  type CSSProperties,
  type ForwardedRef,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { forwardRef } from "react";

export interface CarouselProps<T> {
  items: T[];
  /** `isClone`: the item is rendered in the loop's second copy (continuous mode). */
  renderItem: (item: T, index: number, isClone?: boolean) => ReactNode;
  getKey: (item: T, index: number) => string;
  /** 1 or 2 stacked rows scrolling together. Auto-placement: item 1 → top row, 2 → bottom, 3 → top, ... */
  rows?: 1 | 2;
  rowHeights?: [number, number];
  /**
   * Continuous mode (auto-scrolling loop, see `useAutoScroll`): the items are
   * rendered a second time, hidden from assistive tech and keyboard, so the
   * rail can wrap around without a visible jump; scroll-snap and CSS smooth
   * scrolling are off (both fight a frame-by-frame scroll).
   */
  continuous?: boolean;
  /**
   * Continuous mode: leave the second copy clickable instead of `inert`, for a
   * rail whose items must work wherever they are on screen. The copy is still
   * hidden from assistive tech; `renderItem`'s `isClone` lets an item take its
   * own links out of the tab order.
   */
  interactiveClones?: boolean;
  /** Overrides the default item spacing (`gap-2 md:gap-x-2 md:gap-y-3`). */
  gapClassName?: string;
}

/**
 * `rowHeights` is a MINIMUM, never a hard cap: `overflow-x-auto` forces
 * `overflow-y` to `auto` too (CSS rule, no way to opt out per-axis), so a
 * bare pixel `grid-template-rows` used to silently clip any item that
 * rendered even a few px taller than it — badges/buttons cut off with
 * the scrollbar hidden, no visual sign anything was wrong. `minmax(Hpx,
 * auto)` lets a row grow to fit real content instead of clipping it.
 * Exported so a regression test can assert on it directly, without
 * needing a real browser layout pass.
 */
export function getCarouselRowTemplate(rows: 1 | 2, rowHeights: [number, number]): string {
  return rows === 2
    ? `minmax(${rowHeights[0]}px, auto) minmax(${rowHeights[1]}px, auto)`
    : `minmax(${rowHeights[0]}px, auto)`;
}

function CarouselInner<T>(
  { items, renderItem, getKey, rows = 2, rowHeights = [230, 220], continuous = false, interactiveClones = false, gapClassName = "gap-2 md:gap-x-2 md:gap-y-3" }: CarouselProps<T>,
  ref: ForwardedRef<HTMLDivElement>
) {
  const innerRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ startX: number; startScroll: number; active: boolean }>({
    startX: 0,
    startScroll: 0,
    active: false,
  });

  function setRefs(node: HTMLDivElement | null) {
    innerRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  }

  function scrollByPage(direction: 1 | -1) {
    const el = innerRef.current;
    if (!el) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      scrollByPage(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      scrollByPage(-1);
    }
  }

  // Mouse drag-to-scroll (bonus, desktop only — touch already scrolls natively).
  function handleMouseDown(event: MouseEvent) {
    const el = innerRef.current;
    if (!el) return;
    drag.current = { startX: event.clientX, startScroll: el.scrollLeft, active: true };
  }
  function handleMouseMove(event: MouseEvent) {
    if (!drag.current.active) return;
    const el = innerRef.current;
    if (!el) return;
    el.scrollLeft = drag.current.startScroll - (event.clientX - drag.current.startX);
  }
  function endDrag() {
    drag.current.active = false;
  }

  return (
    // `auto-cols-min`: without it, implicit "auto" columns stretch to fill any
    // leftover container width once there are too few items to fill a row
    // (e.g. a 2-item rail inside a 1280px section), spreading fixed-width
    // cards far apart instead of keeping them packed on the left.
    <div
      ref={setRefs}
      role="list"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={endDrag}
      onMouseLeave={endDrag}
      className={`grid auto-cols-min grid-flow-col grid-rows-1 cursor-grab ${gapClassName} overflow-x-auto overflow-y-hidden overscroll-x-contain ${continuous ? "" : "snap-x snap-mandatory scroll-smooth"} [-ms-overflow-style:none] [scrollbar-width:none] motion-reduce:scroll-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground-strong active:cursor-grabbing [&::-webkit-scrollbar]:hidden md:[grid-template-rows:var(--carousel-rows)]`}
      style={{ "--carousel-rows": getCarouselRowTemplate(rows, rowHeights) } as CSSProperties}
    >
      {items.map((item, index) => (
        <div key={getKey(item, index)} role="listitem" className="snap-start" data-carousel-item={index === 0 ? "first" : undefined}>
          {renderItem(item, index)}
        </div>
      ))}
      {continuous &&
        items.map((item, index) => (
          // The loop's second copy: never announced, and (unless `interactiveClones`) never focusable or clickable.
          <div key={`clone-${getKey(item, index)}`} aria-hidden inert={interactiveClones ? undefined : true} data-carousel-clone={index === 0 ? "first" : undefined}>
            {renderItem(item, index, true)}
          </div>
        ))}
    </div>
  );
}

/**
 * Generic rail: 1 or 2 rows scrolling together in one container, items
 * auto-placed via CSS grid's column-flow (no manual row bucketing
 * needed — `grid-auto-flow: column` with 2 explicit rows does exactly
 * "1 → top, 2 → bottom, 3 → top, ..." on its own). The scroll/paging
 * *logic* lives in `useCarousel`, used by whoever renders the arrows
 * and dots (see PromoSection) — this component only owns the ref and
 * the actual scrollable markup.
 */
export const Carousel = forwardRef(CarouselInner) as <T>(
  props: CarouselProps<T> & { ref?: ForwardedRef<HTMLDivElement> }
) => ReactElement;
