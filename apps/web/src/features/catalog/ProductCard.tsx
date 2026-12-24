import { Checkbox } from "@/src/components/atoms/Checkbox/Checkbox";
import { computeDiscountPercent, formatEditorialTag, type Product } from "@/src/domain/catalog";
import { formatFavoriteUnitPrice, getStockStatusConfig, type FavoriteProduct } from "@/src/domain/favorites";
import { formatPromoBadge, type PromoProduct } from "@/src/domain/promotions";
import { formatProductCardBadge, type ProductCardBadge, type RelatedProduct, type SearchResultProduct } from "@/src/domain/product-cards";
import type { DealLabelTone, DealProduct } from "@/src/domain/store-deals";
import { formatPackagingUnitPrice } from "@/src/domain/unit-price";
import { useAddProductToCart, type CartProductInput } from "@/src/hooks/useAddProductToCart";
import { useFavorites } from "@/src/hooks/useFavorites";
import { routes } from "@/src/lib/routing/routes";

import { OriginFoot, ProductTile, type ProductTileBadgeTone, type ProductTileProps } from "./ProductTile";

export type ProductCardProps =
  | { variant: "catalog"; product: Product }
  | {
      variant: "promo";
      product: PromoProduct;
      /** False when every card in view is already scoped to one store — the shop name would be redundant then (rule 9: "UneSeuleBoutique"). Defaults to true. */
      showStoreName?: boolean;
    }
  | { variant: "deal"; product: DealProduct }
  | {
      variant: "favorite";
      product: FavoriteProduct;
      /** "Gérer la sélection" mode (F4) — shows a checkbox and hides the "+" while active. Defaults to false. */
      selectable?: boolean;
      isSelected?: boolean;
      onToggleSelect?: (productId: string) => void;
    }
  | { variant: "related"; product: RelatedProduct }
  | { variant: "search"; product: SearchResultProduct };

/** Every product shape here shares these exact fields — one builder instead of repeating the same object literal for every "+". */
function toCartItem(product: {
  id: string;
  name: string;
  packagingLabel: string;
  price: number;
  image: { src?: string; alt: string };
  storeSlug: string;
  storeName: string;
  stockQuantity?: number;
}): CartProductInput {
  return {
    id: product.id,
    name: product.name,
    packagingLabel: product.packagingLabel,
    price: product.price,
    image: product.image,
    storeSlug: product.storeSlug,
    storeName: product.storeName,
    stockQuantity: product.stockQuantity,
  };
}

const DEAL_LABEL_CLASSES: Record<DealLabelTone, string> = {
  neutral: "text-mk-muted",
  success: "text-mk-forest",
  warning: "text-warning",
  danger: "text-mk-red",
};

const CARD_BADGE_TONE: Record<ProductCardBadge["kind"], ProductTileBadgeTone> = {
  discount: "promo",
  bio: "light",
  label: "light",
};

function cardBadge(badge: ProductCardBadge | undefined) {
  return badge ? { label: formatProductCardBadge(badge), tone: CARD_BADGE_TONE[badge.kind] } : null;
}

/** A deal's badge: the shop's own wording, else the computed discount (incohérence #3: "sans badge fourni, retombe sur le % calculé"). */
function dealBadge(product: DealProduct) {
  if (product.badge) return { label: formatPromoBadge(product.badge), tone: "promo" as const };
  if (product.compareAtPrice == null) return null;
  const percent = computeDiscountPercent(product.price, product.compareAtPrice);
  return percent > 0 ? { label: `-${percent}%`, tone: "promo" as const } : null;
}

function packagingWithUnitPrice(price: number, packagingLabel: string) {
  const unitPrice = formatPackagingUnitPrice(price, packagingLabel);
  return unitPrice ? `${packagingLabel} · ${unitPrice}` : packagingLabel;
}

const STOCK_TONE_CLASSES = { success: "text-mk-forest", warning: "text-warning", danger: "text-mk-red" } as const;

/**
 * Every product card of the customer journey (deals, promos, search,
 * favorites, similar products, aisles) as the home's `ProductTile`: one look
 * everywhere, each preset only choosing the badge, the lines under the name
 * and whether a "+" is shown.
 */
export function ProductCard(props: ProductCardProps) {
  const { favoriteIds } = useFavorites();
  const { addToCart, dialog } = useAddProductToCart();
  const { product } = props;
  const isFavorite = props.variant === "favorite" ? true : favoriteIds.has(product.id);

  const common: Pick<ProductTileProps, "id" | "name" | "href" | "storeSlug" | "image" | "price" | "isFavorite" | "onAdd"> = {
    id: product.id,
    name: product.name,
    href: routes.main.epicerieProduit(product.storeSlug, product.slug),
    storeSlug: product.storeSlug,
    image: product.image,
    price: product.price,
    isFavorite,
    onAdd: () => addToCart(toCartItem(product)),
  };

  let tile;
  switch (props.variant) {
    case "favorite": {
      const stock = getStockStatusConfig(props.product.stockStatus);
      tile = (
        <ProductTile
          {...common}
          onAdd={props.selectable ? undefined : common.onAdd}
          isOutOfStock={props.product.stockStatus === "out-of-stock"}
          topLeft={
            props.selectable ? (
              <span className="flex size-7 items-center justify-center rounded-full bg-white/95 shadow-[0_1px_4px_rgba(0,0,0,0.15)]">
                <Checkbox
                  checked={props.isSelected ?? false}
                  disabled={props.product.stockStatus === "out-of-stock"}
                  onChange={() => props.onToggleSelect?.(props.product.id)}
                  aria-label={`${props.isSelected ? "Désélectionner" : "Sélectionner"} ${props.product.name}`}
                />
              </span>
            ) : undefined
          }
          meta={`${props.product.packagingLabel} · ${formatFavoriteUnitPrice(props.product.price, props.product.unitBasis)}`}
          foot={
            stock ? (
              <span className={STOCK_TONE_CLASSES[stock.tone]}>
                {stock.label} · {props.product.storeName}
              </span>
            ) : (
              <OriginFoot storeName={props.product.storeName} />
            )
          }
        />
      );
      break;
    }
    case "deal":
      tile = (
        <ProductTile
          {...common}
          compareAtPrice={props.product.compareAtPrice}
          isOutOfStock={props.product.isOutOfStock}
          badge={dealBadge(props.product)}
          meta={packagingWithUnitPrice(props.product.price, props.product.packagingLabel)}
          foot={
            props.product.dealLabel ? (
              <span className={DEAL_LABEL_CLASSES[props.product.dealLabel.tone]}>{props.product.dealLabel.text}</span>
            ) : (
              <OriginFoot origin={props.product.origin} storeName={props.product.storeName} />
            )
          }
        />
      );
      break;
    case "related":
    case "search": {
      const annotation = props.product.annotation;
      const editorialTag = props.variant === "search" ? props.product.editorialTag : undefined;
      tile = (
        <ProductTile
          {...common}
          compareAtPrice={annotation?.kind === "compareAt" ? annotation.amount : undefined}
          isOutOfStock={props.product.isOutOfStock}
          badge={cardBadge(props.product.badge)}
          meta={annotation?.kind === "unitPrice" ? `${props.product.packagingLabel} · ${annotation.label}` : props.product.packagingLabel}
          foot={
            annotation?.kind === "inStock" ? (
              <span className="text-mk-forest">En stock · {props.product.storeName}</span>
            ) : editorialTag ? (
              <span className="text-mk-forest">{editorialTag}</span>
            ) : (
              <OriginFoot storeName={props.product.storeName} />
            )
          }
        />
      );
      break;
    }
    case "promo":
      tile = (
        <ProductTile
          {...common}
          compareAtPrice={props.product.compareAtPrice}
          isOutOfStock={props.product.isOutOfStock}
          badge={{ label: formatPromoBadge(props.product.badge), tone: "promo" }}
          meta={packagingWithUnitPrice(props.product.price, props.product.packagingLabel)}
          foot={(props.showStoreName ?? true) ? <OriginFoot origin={props.product.origin} storeName={props.product.storeName} /> : undefined}
        />
      );
      break;
    case "catalog":
      tile = (
        <ProductTile
          {...common}
          compareAtPrice={props.product.compareAtPrice}
          isOutOfStock={props.product.isOutOfStock}
          badge={props.product.tag ? { label: formatEditorialTag(props.product.tag), tone: "light" } : null}
          meta={packagingWithUnitPrice(props.product.price, props.product.packagingLabel)}
          foot={<OriginFoot origin={props.product.origin} storeName={props.product.storeName} />}
        />
      );
      break;
  }

  return (
    <>
      {tile}
      {dialog}
    </>
  );
}
