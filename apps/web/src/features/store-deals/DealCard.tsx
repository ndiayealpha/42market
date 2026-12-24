"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import type { DealProduct } from "@/src/domain/store-deals";
import { MaskIcon } from "@/src/features/home/MaskIcon";
import { useAddProductToCart } from "@/src/hooks/useAddProductToCart";
import { useFavorites } from "@/src/hooks/useFavorites";
import { useToggleFavorite } from "@/src/hooks/useToggleFavorite";
import { useCartLinesActions, useCartLinesState } from "@/src/lib/cart/cart-lines.store";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { formatDealBadge } from "./deal-types";

export interface DealCardProps {
  product: DealProduct;
  /** First cards in view: loaded at once rather than lazily. */
  eager?: boolean;
}

const SQUARE_BUTTON =
  "flex size-6 items-center justify-center text-white outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown";

/**
 * Figma "Bons plans par épiceries" card (176px): the photo with its red
 * vignette (the real discount, "Flash" when running) and the favorite, the
 * price and the struck-through one, the name, packaging · shop, then the
 * real footer label ("Date courte", "Plus que 3", "Vente flash") and a
 * square "+" (a "− quantity +" stepper once the product is in the cabas).
 */
export function DealCard({ product, eager }: DealCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const { addToCart, dialog } = useAddProductToCart();
  const { favoriteIds } = useFavorites();
  const toggleFavorite = useToggleFavorite("product");
  const cart = useCartLinesState();
  const { updateQuantity } = useCartLinesActions();
  const cartLine = cart.storeSlug === product.storeSlug ? cart.lines.find((line) => line.productId === product.id) : undefined;
  const inCart = cartLine?.quantity ?? 0;
  const isFavorite = favoriteIds.has(product.id);
  const badge = formatDealBadge(product);
  const footerLabel = product.isOutOfStock ? "Rupture de stock" : (product.dealLabel?.text ?? (product.isFlashSale ? "Vente flash" : null));
  const meta = [product.packagingLabel, product.storeName].filter(Boolean).join(" · ");

  const add = () =>
    addToCart({
      id: product.id,
      name: product.name,
      packagingLabel: product.packagingLabel,
      price: product.price,
      image: product.image,
      storeSlug: product.storeSlug,
      storeName: product.storeName,
      stockQuantity: product.stockQuantity,
    });

  return (
    <>
      <article className="group relative flex h-full flex-col border border-mk-line/60 bg-white">
        <div className="relative h-[130px] shrink-0 overflow-hidden bg-mk-page">
          {imageFailed || !product.image.src ? (
            <Image src="/logo-mark.svg" alt="" fill sizes="176px" className="object-contain p-8 opacity-25" />
          ) : (
            <Image
              src={product.image.src}
              alt=""
              fill
              sizes="176px"
              loading={eager ? "eager" : undefined}
              className={`object-cover transition-transform duration-300 group-hover:scale-[1.04] motion-reduce:transition-none ${product.isOutOfStock ? "opacity-60" : ""}`}
              onError={() => setImageFailed(true)}
            />
          )}
          {badge && (
            <span className="absolute top-2 left-2 max-w-[calc(100%-3rem)] truncate bg-mk-red px-1.5 py-0.5 text-[10px] leading-[14px] font-bold text-white">
              {badge}
            </span>
          )}
          <button
            type="button"
            aria-pressed={isFavorite}
            aria-label={isFavorite ? `Retirer ${product.name} des favoris` : `Ajouter ${product.name} aux favoris`}
            onClick={() => toggleFavorite.mutate({ itemId: product.id, isFavorite: !isFavorite })}
            className="absolute top-2 right-2 z-10 flex size-[26px] items-center justify-center rounded-full border border-mk-line/60 bg-white outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
          >
            <MaskIcon src={`/figma/home/store-heart${isFavorite ? "-filled" : ""}.svg`} size={14} className={isFavorite ? "text-mk-red" : "text-mk-brown"} />
          </button>
        </div>

        <div className="flex flex-1 flex-col p-[9px] pt-2.5">
          <p className="flex items-baseline gap-1.5">
            <span className="text-sm leading-5 font-bold text-mk-brown">{formatPrice(product.price)}</span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <s className="text-[10px] leading-[14px] text-mk-muted">
                <span className="sr-only">au lieu de </span>
                {formatPrice(product.compareAtPrice)}
              </s>
            )}
          </p>
          <h3 className="mt-0.5 line-clamp-1 text-[11px] leading-4 font-semibold text-mk-ink">
            <Link
              href={routes.main.epicerieProduit(product.storeSlug, product.slug)}
              title={product.name}
              className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-mk-brown"
            >
              {product.name}
            </Link>
          </h3>
          {meta && <p className="mt-0.5 line-clamp-1 text-[10px] leading-[14px] text-mk-muted">{meta}</p>}

          <div className="mt-auto flex min-h-6 items-center justify-between gap-2 pt-2.5">
            <span className={`truncate text-[10px] leading-[14px] font-medium ${product.isOutOfStock ? "text-mk-muted" : "text-mk-red"}`}>{footerLabel}</span>
            {!product.isOutOfStock &&
              (cartLine ? (
                <div className="relative z-10 flex shrink-0 items-center bg-mk-forest text-white">
                  <button
                    type="button"
                    onClick={() => updateQuantity(cartLine.id, inCart - 1)}
                    aria-label={inCart === 1 ? `Retirer ${product.name} du cabas` : `Retirer un ${product.name} (${inCart} dans votre cabas)`}
                    className={`${SQUARE_BUTTON} hover:bg-white/15`}
                  >
                    <Icon name={inCart === 1 ? "trash" : "minus"} size={12} />
                  </button>
                  <span aria-live="polite" className="min-w-4 text-center text-xs font-bold">
                    {inCart}
                  </span>
                  <button type="button" onClick={add} aria-label={`Ajouter encore ${product.name} (${inCart} dans votre cabas)`} className={`${SQUARE_BUTTON} hover:bg-white/15`}>
                    <Icon name="plus" size={12} />
                  </button>
                </div>
              ) : (
                <button type="button" onClick={add} aria-label={`Ajouter ${product.name} au cabas`} className={`${SQUARE_BUTTON} relative z-10 shrink-0 bg-mk-cocoa hover:bg-mk-brown`}>
                  <Icon name="plus" size={14} />
                </button>
              ))}
          </div>
        </div>
      </article>
      {dialog}
    </>
  );
}
