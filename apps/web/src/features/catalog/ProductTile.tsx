"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { MaskIcon } from "@/src/features/home/MaskIcon";
import { useToggleFavorite } from "@/src/hooks/useToggleFavorite";
import { useCartLinesActions, useCartLinesState } from "@/src/lib/cart/cart-lines.store";
import { formatPrice } from "@/src/lib/format";

export type ProductTileBadgeTone = "promo" | "new" | "light";

const BADGE_CLASSES: Record<ProductTileBadgeTone, string> = {
  promo: "bg-mk-red text-white",
  new: "bg-mk-sky-strong text-white",
  light: "bg-white/95 text-mk-brown shadow-[0_1px_3px_rgba(33,13,11,0.15)]",
};

export interface ProductTileProps {
  id: string;
  name: string;
  href: string;
  /** The product's shop: the "+" shows the quantity only for the cabas of that shop. */
  storeSlug: string;
  image: { src?: string; fit?: "cover" | "contain" };
  price: number;
  compareAtPrice?: number | null;
  /** "/ 500g": printed right after the price (new arrivals). */
  priceSuffix?: string;
  badge?: { label: string; tone: ProductTileBadgeTone } | null;
  /** Packaging · unit price, under the name. */
  meta?: ReactNode;
  /** Last line (origin · shop in green by default, or a deal label / stock status). */
  foot?: ReactNode;
  isOutOfStock?: boolean;
  isFavorite: boolean;
  /** No "+" when absent. */
  onAdd?: () => void;
  /** Extra control over the photo's top-left corner (e.g. a selection checkbox), shown instead of the badge. */
  topLeft?: ReactNode;
  /** First tiles in view: loaded at once rather than lazily. */
  eager?: boolean;
  sizes?: string;
  /** Position in a ranking (1 = first): read out with the name (the rail draws the numeral). */
  rank?: number;
}

const DEFAULT_SIZES = "(min-width: 1440px) 190px, (min-width: 1024px) 16vw, (min-width: 640px) 25vw, 50vw";

/**
 * The one product tile of the customer journey (home rails, shop aisles,
 * deals, new arrivals, search, favorites, similar products), light and
 * frameless like the home: the photo carries the badge, the favorite and a
 * round "+" (a green "− quantity +" stepper once the product is in the cabas);
 * below, the price first, then the name, the size and the last line.
 */
export function ProductTile({
  id,
  name,
  href,
  storeSlug,
  image,
  price,
  compareAtPrice,
  priceSuffix,
  badge,
  meta,
  foot,
  isOutOfStock = false,
  isFavorite,
  onAdd,
  topLeft,
  eager,
  sizes = DEFAULT_SIZES,
  rank,
}: ProductTileProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const toggleFavorite = useToggleFavorite("product");
  const cart = useCartLinesState();
  const { updateQuantity } = useCartLinesActions();
  const cartLine = cart.storeSlug === storeSlug ? cart.lines.find((line) => line.productId === id) : undefined;
  const inCart = cartLine?.quantity ?? 0;
  const discounted = compareAtPrice != null && compareAtPrice > price;

  return (
    <article className={`group relative flex h-full flex-col ${isOutOfStock ? "opacity-70" : ""}`}>
      <div className="relative aspect-square overflow-hidden rounded-xl bg-mk-page">
        {imageFailed || !image.src ? (
          <Image src="/logo-mark.svg" alt="" fill sizes="184px" className="object-contain p-10 opacity-25" />
        ) : (
          <Image
            src={image.src}
            alt=""
            fill
            sizes={sizes}
            loading={eager ? "eager" : undefined}
            className={`transition-transform duration-300 group-hover:scale-[1.04] motion-reduce:transition-none ${image.fit === "contain" ? "object-contain p-3" : "object-cover"}`}
            onError={() => setImageFailed(true)}
          />
        )}
        {topLeft ? (
          <span className="absolute top-2 left-2 z-10">{topLeft}</span>
        ) : (
          badge && (
            <span className={`absolute top-2 left-2 max-w-[calc(100%-3.5rem)] truncate rounded-md px-1.5 py-0.5 text-[10px] leading-[15px] font-bold ${BADGE_CLASSES[badge.tone]}`}>
              {badge.label}
            </span>
          )
        )}
        <button
          type="button"
          aria-pressed={isFavorite}
          aria-label={isFavorite ? `Retirer ${name} des favoris` : `Ajouter ${name} aux favoris`}
          onClick={() => toggleFavorite.mutate({ itemId: id, isFavorite: !isFavorite })}
          className="absolute top-2 right-2 z-10 flex size-8 items-center justify-center rounded-full bg-white/95 shadow-[0_1px_3px_rgba(33,13,11,0.15)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
        >
          <MaskIcon src={`/figma/home/store-heart${isFavorite ? "-filled" : ""}.svg`} size={15} className={isFavorite ? "text-mk-red" : "text-mk-brown"} />
        </button>
        {isOutOfStock ? (
          <span className="absolute inset-x-0 bottom-0 bg-mk-brown/80 py-1 text-center text-[11px] leading-4 font-semibold text-white">Rupture de stock</span>
        ) : (
          onAdd &&
          (cartLine ? (
            // In the cabas: a green "− quantity +" stepper (the "−" on 1 removes it, shown as a bin).
            <div className="absolute right-2 bottom-2 z-10 flex h-9 items-center rounded-full bg-mk-forest text-white shadow-[0_2px_6px_rgba(33,13,11,0.25)]">
              <button
                type="button"
                onClick={() => updateQuantity(cartLine.id, inCart - 1)}
                aria-label={inCart === 1 ? `Retirer ${name} du cabas` : `Retirer un ${name} (${inCart} dans votre cabas)`}
                className="flex size-9 items-center justify-center rounded-full outline-none hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
              >
                <Icon name={inCart === 1 ? "trash" : "minus"} size={15} decorative />
              </button>
              <span aria-live="polite" className="min-w-4 text-center text-sm font-bold">
                {inCart}
              </span>
              <button
                type="button"
                onClick={onAdd}
                aria-label={`Ajouter encore ${name} (${inCart} dans votre cabas)`}
                className="flex size-9 items-center justify-center rounded-full outline-none hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
              >
                <Icon name="plus" size={15} decorative />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onAdd}
              aria-label={`Ajouter ${name} au panier`}
              className="absolute right-2 bottom-2 z-10 flex size-9 items-center justify-center rounded-full bg-white text-mk-brown shadow-[0_2px_6px_rgba(33,13,11,0.25)] outline-none transition-transform hover:scale-105 hover:bg-mk-brown hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown motion-reduce:transition-none"
            >
              <Icon name="plus" size={16} decorative />
            </button>
          ))
        )}
      </div>

      <div className="flex flex-1 flex-col gap-0.5 pt-2">
        <p className="flex items-baseline gap-1.5">
          <span className={`text-[15px] leading-5 font-bold ${discounted ? "text-mk-red" : "text-mk-brown"}`}>{formatPrice(price)}</span>
          {discounted && (
            <span className="text-[11px] leading-4 text-mk-muted line-through">
              <span className="sr-only">au lieu de </span>
              {formatPrice(compareAtPrice)}
            </span>
          )}
          {priceSuffix && <span className="text-[11px] leading-4 text-mk-muted">{priceSuffix}</span>}
        </p>
        <h3 className="line-clamp-2 text-[13px] leading-[18px] font-semibold text-mk-brown">
          <Link
            href={href}
            className="outline-none group-hover:underline group-hover:underline-offset-2 after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-mk-brown"
          >
            {rank !== undefined && <span className="sr-only">N°{rank} : </span>}
            {name}
          </Link>
        </h3>
        {meta && <p className="truncate text-[11px] leading-4 text-mk-muted">{meta}</p>}
        {foot && <div className="mt-0.5 truncate text-[10px] leading-[15px] font-semibold tracking-[0.3px] uppercase">{foot}</div>}
      </div>
    </article>
  );
}

/** "CÔTE D'IVOIRE · ABIDJAN CORNER" in the brand green: the default last line. */
export function OriginFoot({ origin, storeName }: { origin?: string | null; storeName: string }) {
  return <span className="text-mk-forest">{origin ? `${origin} · ${storeName}` : storeName}</span>;
}
