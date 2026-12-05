"use client";

import { useEffect, useRef } from "react";

import { LoadMore, type LoadMoreProps } from "./LoadMore";

/** Starts loading this far before the end of the list actually shows. */
const PRELOAD_MARGIN = "400px";

/**
 * `LoadMore` plus infinite scroll: reaching the bottom of the list loads the
 * next page by itself (the button shows "Chargement…" meanwhile). The button
 * stays as the fallback — keyboard and screen-reader users, browsers
 * without IntersectionObserver, or after a failed page.
 */
export function InfiniteLoadMore(props: LoadMoreProps) {
  const sentinel = useRef<HTMLDivElement>(null);
  const { hasMore, isLoading, isError, onLoadMore } = props;
  // The latest callback, without re-creating the observer on every render.
  const loadMore = useRef(onLoadMore);
  useEffect(() => {
    loadMore.current = onLoadMore;
  }, [onLoadMore]);

  useEffect(() => {
    const element = sentinel.current;
    if (!element || !hasMore || isLoading || isError || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadMore.current();
    }, { rootMargin: PRELOAD_MARGIN });
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasMore, isLoading, isError]);

  return (
    <>
      <div ref={sentinel} aria-hidden className="h-px w-full" />
      <LoadMore {...props} />
    </>
  );
}
