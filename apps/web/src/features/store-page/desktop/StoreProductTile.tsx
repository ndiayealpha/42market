"use client";

import { computeDiscountPercent, type Product } from "@/src/domain/catalog";
import { formatPackagingUnitPrice } from "@/src/domain/unit-price";
import { OriginFoot, ProductTile, type ProductTileBadgeTone } from "@/src/features/catalog/ProductTile";
import type { CartProductInput } from "@/src/hooks/useAddProductToCart";
import { routes } from "@/src/lib/routing/routes";

export interface StoreProductTileProps {
  product: Product;
  isFavorite: boolean;
  onAdd: (item: CartProductInput) => void;
  /** First tiles of the grid, visible on arrival: loaded at once rather than lazily. */
  eager?: boolean;
  /** The photo's rendered width, when the tile sits elsewhere than the store grid (e.g. a home rail). */
  sizes?: string;
  /** Position in a best-sellers ranking (1 = most ordered): read out with the name (the rail draws the big numeral). */
  rank?: number;
}

const GRID_SIZES = "(min-width: 1440px) 184px, (min-width: 1024px) 20vw, (min-width: 640px) 25vw, 50vw";

/** The one badge a tile shows, most telling first: a running discount, then "Nouveau", then a fresh delivery. */
function badgeFor(product: Product): { label: string; tone: ProductTileBadgeTone } | null {
  const discount = product.compareAtPrice ? computeDiscountPercent(product.price, product.compareAtPrice) : 0;
  if (discount > 0) return { label: `-${discount}%`, tone: "promo" };
  if (product.isNew) return { label: "NOUVEAU", tone: "new" };
  if (product.tag === "arrivage") return { label: "ARRIVAGE", tone: "new" };
  return null;
}

/** A catalog product (store grid and home rails) as the shared `ProductTile`. */
export function StoreProductTile({ product, isFavorite, onAdd, eager, sizes = GRID_SIZES, rank }: StoreProductTileProps) {
  const unitPrice = formatPackagingUnitPrice(product.price, product.packagingLabel);

  return (
    <ProductTile
      id={product.id}
      name={product.name}
      href={routes.main.epicerieProduit(product.storeSlug, product.slug)}
      storeSlug={product.storeSlug}
      image={product.image}
      price={product.price}
      compareAtPrice={product.compareAtPrice}
      badge={badgeFor(product)}
      meta={
        <>
          {product.packagingLabel}
          {unitPrice && <span> · {unitPrice}</span>}
        </>
      }
      foot={<OriginFoot origin={product.origin} storeName={product.storeName} />}
      isOutOfStock={product.isOutOfStock}
      isFavorite={isFavorite}
      onAdd={() =>
        onAdd({
          id: product.id,
          name: product.name,
          packagingLabel: product.packagingLabel,
          price: product.price,
          image: product.image,
          storeSlug: product.storeSlug,
          storeName: product.storeName,
          stockQuantity: product.stockQuantity,
        })
      }
      eager={eager}
      sizes={sizes}
      rank={rank}
    />
  );
}
