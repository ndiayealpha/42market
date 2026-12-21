"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { StoreProductTile } from "@/src/features/store-page/desktop/StoreProductTile";
import { useAddProductToCart } from "@/src/hooks/useAddProductToCart";
import { useFavorites } from "@/src/hooks/useFavorites";
import { type HomeProductsKind, useHomeProducts } from "@/src/hooks/useHomeProducts";

import { MaskIcon } from "./MaskIcon";

/** Tile width: ~2.3 tiles on a phone (the next one peeks, so the row reads as scrollable), fixed from tablets. */
const TILE = "w-[42vw] max-w-[188px] shrink-0 snap-start sm:w-[188px]";
const TILE_SIZES = "(min-width: 640px) 188px, 42vw";

export interface HomeProductRailProps {
  kind: HomeProductsKind;
  title: string;
  /** One short line under the title: why these products. */
  subtitle?: string;
  /** Figma glyph shown before the title (`/figma/home/*.svg`). */
  icon?: string;
  /** Shops around the visitor: the rail lists their products only. */
  storeSlugs: string[];
  seeAll?: { href: string; label: string };
}

/** Best sellers: a top 10, like a chart. */
const RANKED_LIMIT = 10;

/**
 * A titled, horizontally scrolling row of real products from the shops
 * around, each kind with its own look so three rows never read as one:
 * promotions sit on a tinted band, best sellers are a numbered top 10, the
 * arrivals stay a plain row. The same tile as the store page, so "+" adds to
 * the cabas with the usual one-store rule. Shown only once it has products:
 * the home never displays an empty shelf.
 */
export function HomeProductRail({ kind, title, subtitle, icon, storeSlugs, seeAll }: HomeProductRailProps) {
  const titleId = useId();
  const { products, isLoading } = useHomeProducts(kind, storeSlugs);
  const { favoriteIds } = useFavorites("product");
  const { addToCart, dialog } = useAddProductToCart();
  const trackRef = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  const updateEdges = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setEdges({ start: track.scrollLeft <= 4, end: track.scrollLeft + track.clientWidth >= track.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    updateEdges();
    window.addEventListener("resize", updateEdges);
    return () => window.removeEventListener("resize", updateEdges);
  }, [updateEdges, products.length]);

  // No placeholder while loading: an empty rail would collapse and move the page (CLS); it appears only with products.
  if (isLoading || products.length === 0) return null;

  const ranked = kind === "best";
  // Best sellers keep their ranking; elsewhere in stock first: a sold-out product stays visible, but never leads the row.
  const ordered = ranked ? products.slice(0, RANKED_LIMIT) : [...products].sort((a, b) => Number(a.isOutOfStock) - Number(b.isOutOfStock));
  const band = kind === "promo";

  function scrollByPage(direction: 1 | -1) {
    const track = trackRef.current;
    if (!track) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollBy({ left: direction * track.clientWidth * 0.85, behavior: reduceMotion ? "auto" : "smooth" });
  }

  const arrow = "flex size-8 items-center justify-center rounded-full border border-mk-line bg-white text-mk-brown outline-none hover:bg-mk-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown disabled:cursor-default disabled:opacity-35 disabled:hover:bg-white";

  return (
    <section
      aria-labelledby={titleId}
      className={`mk-type-native flex min-w-0 flex-col gap-3 ${band ? "-mx-4 bg-mk-red-soft/70 px-4 py-5 sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-2xl lg:px-6 lg:py-6" : ""}`}
    >
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id={titleId} className="flex items-center gap-2 font-heading text-xl leading-7 font-bold text-mk-brown lg:text-lg">
            {icon && <MaskIcon src={icon} size={18} className={`shrink-0 ${band ? "text-mk-red" : ""}`} />}
            <span className="min-w-0">{title}</span>
          </h2>
          {subtitle && <p className="mt-0.5 text-[13px] leading-5 text-mk-muted lg:text-xs lg:leading-4">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {seeAll && (
            <Link
              href={seeAll.href}
              className="flex h-8 items-center rounded-full border border-mk-line bg-white px-3 text-[12px] leading-4 font-semibold whitespace-nowrap text-mk-brown hover:bg-mk-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown lg:text-[11px]"
            >
              {seeAll.label} →
            </Link>
          )}
          {/* Touch screens swipe; the arrows are for mouse and keyboard users. */}
          <div className="hidden items-center gap-1.5 lg:flex">
            <button type="button" onClick={() => scrollByPage(-1)} disabled={edges.start} aria-label={`${title} : produits précédents`} className={arrow}>
              <Icon name="chevron-left" size={16} decorative />
            </button>
            <button type="button" onClick={() => scrollByPage(1)} disabled={edges.end} aria-label={`${title} : produits suivants`} className={arrow}>
              <Icon name="chevron-right" size={16} decorative />
            </button>
          </div>
        </div>
      </div>

      <ul
        ref={trackRef}
        onScroll={updateEdges}
        className={`-mx-4 flex snap-x snap-mandatory scroll-px-4 overflow-x-auto ${ranked ? "gap-4 lg:gap-5" : "gap-3"} px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:px-0 [&::-webkit-scrollbar]:hidden`}
      >
        {ordered.map((product, index) =>
          ranked ? (
            <li key={product.id} className={`flex shrink-0 snap-start ${index + 1 >= 10 ? "pl-[76px] lg:pl-[108px]" : "pl-[46px] lg:pl-[60px]"}`}>
              <div className="relative flex w-[38vw] max-w-[168px] sm:w-[168px] [&>article]:w-full">
                {/* The big chart numeral, on the photo's square, its edge tucked under the photo; the tile reads the rank out. */}
                <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 aspect-square">
                  <span className="absolute right-[calc(100%-6px)] bottom-[-4px] font-heading text-[68px] lg:right-[calc(100%-14px)] leading-[0.75] font-extrabold tracking-[-0.06em] text-white [-webkit-text-stroke:2px_var(--color-mk-brown)] lg:text-[112px]">
                    {index + 1}
                  </span>
                </span>
                <StoreProductTile product={product} isFavorite={favoriteIds.has(product.id)} onAdd={addToCart} sizes={TILE_SIZES} rank={index + 1} />
              </div>
            </li>
          ) : (
            <li key={product.id} className={`${TILE} flex`}>
              <div className="flex w-full [&>article]:w-full">
                <StoreProductTile product={product} isFavorite={favoriteIds.has(product.id)} onAdd={addToCart} sizes={TILE_SIZES} />
              </div>
            </li>
          ),
        )}
      </ul>
      {dialog}
    </section>
  );
}
