"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductPrice } from "@/src/components/atoms/ProductPrice/ProductPrice";
import type { NewArrivalProduct } from "@/src/domain/new-arrival";
import { MaskIcon } from "@/src/features/home/MaskIcon";
import { useAddProductToCart } from "@/src/hooks/useAddProductToCart";
import { useFavorites } from "@/src/hooks/useFavorites";
import { useToggleFavorite } from "@/src/hooks/useToggleFavorite";
import { useCartLinesActions, useCartLinesState } from "@/src/lib/cart/cart-lines.store";
import { routes } from "@/src/lib/routing/routes";

export interface NewArrivalCardProps {
  product: NewArrivalProduct;
  storeName: string;
  /** First cards in view: loaded at once rather than lazily. */
  eager?: boolean;
}

const STATUS_TEXT_CLASSES: Record<NewArrivalProduct["status"]["tone"], string> = {
  success: "text-mk-forest",
  danger: "text-mk-red",
};

const SQUARE_BUTTON =
  "flex size-7 items-center justify-center text-white outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown";

/**
 * Figma "Nouveautés par épiceries" card (176px): the photo with its vignette
 * (real only: "Stock limité · 8") and the favorite, the price and its unit,
 * the name, origin · detail, then the stock status and a square "+" (a
 * "− quantity +" stepper once the product is in the cabas).
 */
export function NewArrivalCard({ product, storeName, eager }: NewArrivalCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const { addToCart, dialog } = useAddProductToCart();
  const { favoriteIds } = useFavorites();
  const toggleFavorite = useToggleFavorite("product");
  const cart = useCartLinesState();
  const { updateQuantity } = useCartLinesActions();
  const cartLine = cart.storeSlug === product.storeSlug ? cart.lines.find((line) => line.productId === product.id) : undefined;
  const inCart = cartLine?.quantity ?? 0;
  const isFavorite = favoriteIds.has(product.id);
  const isOutOfStock = product.status.tone === "danger";
  const meta = [product.origin, product.detail].filter(Boolean).join(" · ");

  const add = () =>
    addToCart({
      id: product.id,
      name: product.name,
      packagingLabel: product.unit.replace(/^\/\s*/, ""),
      price: product.price,
      image: product.image,
      storeSlug: product.storeSlug,
      storeName,
      stockQuantity: product.stockQuantity,
    });

  return (
    <>
      <article className="group relative flex h-full flex-col border border-mk-line/70 bg-white">
        <div className="relative aspect-[4/3] overflow-hidden bg-mk-page">
          {imageFailed || !product.image.src ? (
            <Image src="/logo-mark.svg" alt="" fill sizes="176px" className="object-contain p-8 opacity-25" />
          ) : (
            <Image
              src={product.image.src}
              alt=""
              fill
              sizes="176px"
              loading={eager ? "eager" : undefined}
              className={`transition-transform duration-300 group-hover:scale-[1.04] motion-reduce:transition-none ${product.image.fit === "contain" ? "object-contain p-3" : "object-cover"}`}
              onError={() => setImageFailed(true)}
            />
          )}
          {product.badge && (
            <span className="absolute top-1.5 left-1.5 max-w-[calc(100%-3rem)] truncate bg-mk-sky-line px-1.5 py-0.5 text-[9px] leading-[13px] font-bold text-mk-sky-ink">
              {product.badge.label}
            </span>
          )}
          <button
            type="button"
            aria-pressed={isFavorite}
            aria-label={isFavorite ? `Retirer ${product.name} des favoris` : `Ajouter ${product.name} aux favoris`}
            onClick={() => toggleFavorite.mutate({ itemId: product.id, isFavorite: !isFavorite })}
            className="absolute top-1.5 right-1.5 z-10 flex size-[26px] items-center justify-center rounded-full border border-mk-line/60 bg-white outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
          >
            <MaskIcon src={`/figma/home/store-heart${isFavorite ? "-filled" : ""}.svg`} size={14} className={isFavorite ? "text-mk-red" : "text-mk-brown"} />
          </button>
        </div>

        <div className="flex flex-1 flex-col p-[11px] pt-2.5">
          <p className="flex items-baseline justify-between gap-2">
            <ProductPrice price={product.price} compareAtPrice={product.compareAtPrice} size="sm" />
            <span className="truncate text-[9px] leading-[13px] text-mk-muted">{product.unit}</span>
          </p>
          <h3 className="mt-0.5 line-clamp-2 text-[11px] leading-[15px] font-bold text-mk-ink">
            <Link
              href={routes.main.epicerieProduit(product.storeSlug, product.productSlug)}
              className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-mk-brown"
            >
              {product.name}
            </Link>
          </h3>
          {meta && <p className="mt-0.5 line-clamp-1 text-[9px] leading-[13px] text-mk-muted">{meta}</p>}

          <div className="mt-auto flex items-center justify-between gap-2 border-t border-mk-line/50 pt-2">
            <span className={`text-[9px] leading-[13px] font-semibold ${STATUS_TEXT_CLASSES[product.status.tone]}`}>● {product.status.label}</span>
            {!isOutOfStock &&
              (cartLine ? (
                <div className="relative z-10 flex items-center bg-mk-forest text-white">
                  <button
                    type="button"
                    onClick={() => updateQuantity(cartLine.id, inCart - 1)}
                    aria-label={inCart === 1 ? `Retirer ${product.name} du cabas` : `Retirer un ${product.name} (${inCart} dans votre cabas)`}
                    className={`${SQUARE_BUTTON} hover:bg-white/15`}
                  >
                    <Icon name={inCart === 1 ? "trash" : "minus"} size={13} />
                  </button>
                  <span aria-live="polite" className="min-w-4 text-center text-xs font-bold">
                    {inCart}
                  </span>
                  <button type="button" onClick={add} aria-label={`Ajouter encore ${product.name} (${inCart} dans votre cabas)`} className={`${SQUARE_BUTTON} hover:bg-white/15`}>
                    <Icon name="plus" size={13} />
                  </button>
                </div>
              ) : (
                <button type="button" onClick={add} aria-label={`Ajouter ${product.name} au cabas`} className={`${SQUARE_BUTTON} relative z-10 bg-mk-cocoa hover:bg-mk-brown`}>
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
