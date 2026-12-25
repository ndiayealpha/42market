import type { ProductDto, ProductTagDto } from "@42markets/contracts";
import { Prisma, type Product, type ProductTag, type ShopCategory } from "@42markets/db";

/**
 * The single place where a product's derived states are computed — never
 * stored, so they can't drift from the data they come from (see the
 * `Product` model's doc comment in schema.prisma).
 */

export const DAY_MS = 24 * 60 * 60 * 1000;
export const NEW_PRODUCT_DAYS = 14;
export const SHORT_DATED_DAYS = 3;

type PromoFields = Pick<Product, "price" | "compareAtPrice" | "promoStartsAt" | "promoEndsAt">;

/**
 * THE promotion rule — every price, list and counter goes through the
 * definitions below (TS, Prisma filter, SQL fragment: keep them in step).
 *
 * Running: a crossed-out price above the price, now inside
 * [promoStartsAt, promoEndsAt) — start included, end excluded, both optional.
 * Displayable: running AND in stock — what the public promo lists and
 * counters show, so they all give the same figures.
 */
export function isPromoRunning(product: PromoFields, now: Date): boolean {
  if (product.compareAtPrice == null || product.compareAtPrice <= product.price) return false;
  if (product.promoStartsAt && product.promoStartsAt > now) return false;
  if (product.promoEndsAt && product.promoEndsAt <= now) return false;
  return true;
}

export function isPromoDisplayable(product: PromoFields & Pick<Product, "stockQuantity">, now: Date): boolean {
  return product.stockQuantity > 0 && isPromoRunning(product, now);
}

/** `now` inside the promotion's optional window. */
export function promoWindowWhere(now: Date): Prisma.ProductWhereInput {
  return { AND: [{ OR: [{ promoStartsAt: null }, { promoStartsAt: { lte: now } }] }, { OR: [{ promoEndsAt: null }, { promoEndsAt: { gt: now } }] }] };
}

/** `isPromoRunning` as a Prisma filter (the price comparison is a field reference, so paging and counts stay in SQL). */
export function runningPromoWhere(fields: Prisma.ProductFieldRefs, now: Date): Prisma.ProductWhereInput {
  return { compareAtPrice: { not: null, gt: fields.price }, ...promoWindowWhere(now) };
}

/** `isPromoDisplayable` as a Prisma filter. */
export function displayablePromoWhere(fields: Prisma.ProductFieldRefs, now: Date): Prisma.ProductWhereInput {
  return { stockQuantity: { gt: 0 }, ...runningPromoWhere(fields, now) };
}

/** `isPromoDisplayable` as a SQL fragment over `products p` — the one raw-SQL copy of the rule. */
export function displayablePromoSql(now: Date): Prisma.Sql {
  return Prisma.sql`p.stock_quantity > 0 AND p.compare_at_price IS NOT NULL AND p.compare_at_price > p.price
      AND (p.promo_starts_at IS NULL OR p.promo_starts_at <= ${now})
      AND (p.promo_ends_at IS NULL OR p.promo_ends_at > ${now})`;
}

/**
 * What a customer pays now. A promotion writes its reduced price in `price`
 * and the regular one in `compareAtPrice`: outside the promotion's window
 * (not started yet, or over), the regular price applies again — the stored
 * columns are never rewritten, the rule is applied on read.
 */
export function effectivePrice(product: PromoFields, now: Date): number {
  if (product.compareAtPrice == null || product.compareAtPrice <= product.price) return product.price;
  return isPromoRunning(product, now) ? product.price : product.compareAtPrice;
}

export function isShortDated(product: Pick<Product, "expiresAt">, now: Date): boolean {
  return product.expiresAt != null && product.expiresAt.getTime() - now.getTime() <= SHORT_DATED_DAYS * DAY_MS;
}

export function isNewProduct(product: Pick<Product, "createdAt">, now: Date): boolean {
  return now.getTime() - product.createdAt.getTime() < NEW_PRODUCT_DAYS * DAY_MS;
}

export function getStockStatus(product: Pick<Product, "stockQuantity" | "lowStockThreshold" | "isActive">): "active" | "low-stock" | "out-of-stock" {
  if (!product.isActive || product.stockQuantity <= 0) return "out-of-stock";
  if (product.stockQuantity <= product.lowStockThreshold) return "low-stock";
  return "active";
}

/** Prisma's `MUR_A_POINT` ↔ the web's `mur-a-point`. */
export function toTagDto(tag: ProductTag | null): ProductTagDto | null {
  return tag ? (tag.toLowerCase().replaceAll("_", "-") as ProductTagDto) : null;
}

export type ProductWithRelations = Product & { category: Pick<ShopCategory, "slug" | "label">; shop: { slug: string; name: string } };

export function toProductDto(product: ProductWithRelations, now: Date): ProductDto {
  const promo = isPromoRunning(product, now);
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description,
    packagingLabel: product.packagingLabel,
    price: effectivePrice(product, now),
    compareAtPrice: promo ? product.compareAtPrice : null,
    promoEndsAtIso: promo && product.promoEndsAt ? product.promoEndsAt.toISOString() : null,
    isShortDated: isShortDated(product, now),
    imageUrl: product.imageUrl,
    galleryImageUrls: product.galleryImageUrls,
    tag: toTagDto(product.tag),
    origin: product.origin,
    aisleSlug: product.category.slug,
    aisleLabel: product.category.label,
    isOutOfStock: product.stockQuantity <= 0,
    isLowStock: getStockStatus(product) === "low-stock",
    stockQuantity: product.stockQuantity,
    isNew: isNewProduct(product, now),
    storeSlug: product.shop.slug,
    storeName: product.shop.name,
  };
}
