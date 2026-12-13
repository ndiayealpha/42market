"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

export interface AutoScrollOptions {
  /** Off: the rail behaves as a plain manual carousel. */
  enabled: boolean;
  speedPxPerSecond: number;
  pauseOnHover: boolean;
}

/** After a manual scroll (wheel, swipe, arrows), auto-scroll waits this long before resuming. */
const RESUME_AFTER_MS = 2500;

/**
 * Width of one full set of items, i.e. where the loop's second copy starts
 * (see Carousel's `continuous` mode). Null when there's no copy rendered.
 */
export function loopWidth(container: HTMLElement): number | null {
  const first = container.querySelector<HTMLElement>("[data-carousel-item='first']");
  const clone = container.querySelector<HTMLElement>("[data-carousel-clone='first']");
  if (!first || !clone) return null;
  return clone.offsetLeft - first.offsetLeft;
}

/** Brings a scroll position back inside [0, width) — the copy makes both ends look identical. */
export function wrapScroll(position: number, width: number): number {
  if (width <= 0) return position;
  return ((position % width) + width) % width;
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Continuous, looping horizontal auto-scroll for a Carousel rail. Returns
 * `loop`: whether the rail should render in continuous mode (only when
 * auto-scroll is on, motion is allowed, and one set of items is wider than
 * the rail — otherwise there's nothing to scroll).
 *
 * Never in the way: it pauses on hover (optional), keyboard focus inside,
 * touch/mouse drag, wheel, a hidden tab or an off-screen rail, and resumes
 * on its own; manual scrolling keeps working and wraps around too.
 */
export function useAutoScroll(
  containerRef: RefObject<HTMLDivElement | null>,
  options: AutoScrollOptions,
  itemCount: number
): { loop: boolean; holdForManualScroll: () => void } {
  const resumeAtRef = useRef(0);
  /** Call before a programmatic manual scroll (arrows): auto-scroll steps aside, then resumes. */
  const holdForManualScroll = useCallback(() => {
    resumeAtRef.current = Date.now() + RESUME_AFTER_MS;
  }, []);
  const [overflows, setOverflows] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const loop = options.enabled && !reducedMotion && overflows && itemCount > 1;

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  // Does one set of items overflow the rail? Measured with or without the copy.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const width = loopWidth(el);
      setOverflows(width !== null ? width > el.clientWidth + 4 : el.scrollWidth > el.clientWidth + 4);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [containerRef, itemCount, loop]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !loop) return;

    let position = el.scrollLeft;
    let lastTime: number | null = null;
    let frame = 0;
    let hovered = false;
    let focused = false;
    let pointerDown = false;
    let visible = true;

    const paused = () =>
      (options.pauseOnHover && hovered) || focused || pointerDown || !visible || document.hidden || Date.now() < resumeAtRef.current || prefersReducedMotion();

    const tick = (time: number) => {
      const width = loopWidth(el);
      const delta = lastTime === null ? 0 : Math.min(time - lastTime, 100);
      lastTime = time;
      if (width) {
        if (paused()) {
          // Never write while paused: that would cancel a smooth arrow scroll or a swipe.
          position = el.scrollLeft;
        } else {
          // Someone scrolled by hand since the last frame: carry on from there.
          if (Math.abs(el.scrollLeft - position) > 2) position = el.scrollLeft;
          // Sub-pixel steps accumulate in `position`; the element may round them.
          position = wrapScroll(position + (options.speedPxPerSecond * delta) / 1000, width);
          el.scrollLeft = position;
        }
      }
      frame = requestAnimationFrame(tick);
    };

    // Manual scrolling past the copy's start wraps back (the two look identical).
    const onScroll = () => {
      const width = loopWidth(el);
      if (width && el.scrollLeft >= width) el.scrollLeft -= width;
    };
    const holdAfterManualScroll = holdForManualScroll;
    const onEnter = () => (hovered = true);
    const onLeave = () => (hovered = false);
    const onFocusIn = () => (focused = true);
    const onFocusOut = (event: FocusEvent) => {
      if (!el.contains(event.relatedTarget as Node | null)) focused = false;
    };
    const onPointerDown = () => (pointerDown = true);
    const onPointerUp = () => {
      pointerDown = false;
      holdAfterManualScroll();
    };

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
    });
    intersection.observe(el);

    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("wheel", holdAfterManualScroll, { passive: true });
    el.addEventListener("keydown", holdAfterManualScroll);
    el.addEventListener("mouseenter", onEnter);
    el.addEventListener("mouseleave", onLeave);
    el.addEventListener("focusin", onFocusIn);
    el.addEventListener("focusout", onFocusOut);
    el.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    el.addEventListener("touchstart", onPointerDown, { passive: true });
    el.addEventListener("touchend", onPointerUp, { passive: true });
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      intersection.disconnect();
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("wheel", holdAfterManualScroll);
      el.removeEventListener("keydown", holdAfterManualScroll);
      el.removeEventListener("mouseenter", onEnter);
      el.removeEventListener("mouseleave", onLeave);
      el.removeEventListener("focusin", onFocusIn);
      el.removeEventListener("focusout", onFocusOut);
      el.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      el.removeEventListener("touchstart", onPointerDown);
      el.removeEventListener("touchend", onPointerUp);
    };
  }, [containerRef, loop, options.pauseOnHover, options.speedPxPerSecond, holdForManualScroll]);

  return { loop, holdForManualScroll };
}
