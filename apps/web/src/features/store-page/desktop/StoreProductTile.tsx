"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { computeDiscountPercent, type Product } from "@/src/domain/catalog";
import { formatPackagingUnitPrice } from "@/src/domain/unit-price";
import { MaskIcon } from "@/src/features/home/MaskIcon";
import type { CartProductInput } from "@/src/hooks/useAddProductToCart";
import { useToggleFavorite } from "@/src/hooks/useToggleFavorite";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

export interface StoreProductTileProps {
  product: Product;
  isFavorite: boolean;
  onAdd: (item: CartProductInput) => void;
  /** First tiles of the grid, visible on arrival: loaded at once rather than lazily. */
  eager?: boolean;
}

/** The one badge a tile shows, most telling first: a running discount, then "Nouveau", then a fresh delivery. */
function badgeFor(product: Product): { label: string; className: string } | null {
  const discount = product.compareAtPrice ? computeDiscountPercent(product.price, product.compareAtPrice) : 0;
  if (discount > 0) return { label: `-${discount}%`, className: "bg-mk-red" };
  if (product.isNew) return { label: "NOUVEAU", className: "bg-mk-sky-strong" };
  if (product.tag === "arrivage") return { label: "ARRIVAGE", className: "bg-mk-sky-strong" };
  return null;
}

/** Figma "Article" of the store page's dense grid: square photo (badge, favorite, add), price + unit price, name, size · store. */
export function StoreProductTile({ product, isFavorite, onAdd, eager }: StoreProductTileProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const toggleFavorite = useToggleFavorite("product");
  const badge = badgeFor(product);
  const unitPrice = formatPackagingUnitPrice(product.price, product.packagingLabel);
  const href = routes.main.epicerieProduit(product.storeSlug, product.slug);

  return (
    <article className={`group relative flex flex-col border border-mk-line/60 bg-white ${product.isOutOfStock ? "opacity-70" : ""}`}>
      <div className="relative m-px aspect-square overflow-hidden bg-mk-page">
        {imageFailed || !product.image.src ? (
          <Image src="/logo-mark.svg" alt="" fill sizes="184px" className="object-contain p-10 opacity-40" />
        ) : (
          <Image
            src={product.image.src}
            alt=""
            fill
            // 2 columns on phones (the mobile store page reuses this grid), ~4 on tablets, ~5 beside the sidebar.
            sizes="(min-width: 1440px) 184px, (min-width: 1024px) 20vw, (min-width: 640px) 25vw, 50vw"
            loading={eager ? "eager" : undefined}
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            onError={() => setImageFailed(true)}
          />
        )}
        {badge && <span className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[10px] leading-[15px] font-bold text-white ${badge.className}`}>{badge.label}</span>}
        <button
          type="button"
          aria-pressed={isFavorite}
          aria-label={isFavorite ? `Retirer ${product.name} des favoris` : `Ajouter ${product.name} aux favoris`}
          onClick={() => toggleFavorite.mutate({ itemId: product.id, isFavorite: !isFavorite })}
          className="absolute top-1.5 right-1.5 z-10 flex size-7 items-center justify-center rounded-full border border-mk-line/60 bg-white outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
        >
          <MaskIcon src={`/figma/home/store-heart${isFavorite ? "-filled" : ""}.svg`} size={14} className={isFavorite ? "text-mk-red" : "text-mk-brown"} />
        </button>
        <button
          type="button"
          disabled={product.isOutOfStock}
          aria-label={product.isOutOfStock ? `${product.name} — rupture de stock` : `Ajouter ${product.name} au panier`}
          onClick={() =>
            onAdd({
              id: product.id,
              name: product.name,
              packagingLabel: product.packagingLabel,
              price: product.price,
              image: product.image,
              storeSlug: product.storeSlug,
              storeName: product.storeName,
            })
          }
          className="absolute right-1.5 bottom-1.5 z-10 flex size-7 items-center justify-center bg-mk-cocoa text-white outline-none hover:bg-mk-brown focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:bg-mk-muted"
        >
          <Icon name={product.isOutOfStock ? "close" : "plus"} size={14} decorative />
        </button>
        {product.isOutOfStock && (
          <span className="absolute bottom-1.5 left-1.5 bg-white/90 px-1.5 py-0.5 text-[10px] leading-[15px] font-semibold text-mk-brown">Rupture</span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-2 pt-2 pb-1.5">
        <p className="flex items-baseline gap-1.5">
          <span className="text-sm leading-5 font-bold text-mk-brown">{formatPrice(product.price)}</span>
          {product.compareAtPrice && (
            <span className="text-[10px] leading-[15px] text-mk-muted line-through">
              <span className="sr-only">au lieu de </span>
              {formatPrice(product.compareAtPrice)}
            </span>
          )}
        </p>
        <p className="h-[15px] text-[10px] leading-[15px] text-mk-muted">{unitPrice}</p>
        <h3 className="mt-1 line-clamp-2 min-h-8 text-[11px] leading-4 font-semibold text-mk-brown">
          <Link href={href} className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-mk-brown">
            {product.name}
          </Link>
        </h3>
        <p className="mt-auto flex items-center justify-between gap-2 border-t border-mk-line/50 pt-1.5 text-[10px] leading-[15px]">
          <span className="min-w-0 truncate text-mk-muted">{product.packagingLabel}</span>
          <span className="shrink-0 truncate font-medium text-mk-forest">{product.storeName}</span>
        </p>
      </div>
    </article>
  );
}
