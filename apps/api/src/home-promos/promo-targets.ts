import {
  type AdminHomePromo,
  type HomePromoContent,
  type HomePromoProductCard,
  type HomePromoProductOption,
  type HomePromoShopOption,
  type HomePromoTargeting,
  type HomePromoUnavailableReason,
  type PublicHomePromo,
  HOME_PROMO_MAX_TILES,
  homePromoHrefSchema,
} from "@42markets/contracts";
import type { Prisma } from "@42markets/db";

import { effectivePrice, isPromoDisplayable, isPromoRunning } from "../catalog/product-rules.js";
import { parisDate } from "../common/paris-time.js";
import { LISTED_SHOP } from "../shops/shop-visibility.js";

/**
 * Where a home block leads and who sees it — pure functions over a block's
 * row, shared by the public rail and the admin list so both always agree.
 */

export const SHOP_FIELDS = {
  id: true,
  name: true,
  slug: true,
  city: true,
  imageUrl: true,
  status: true,
  openedAt: true,
  zone: { select: { id: true, name: true } },
} satisfies Prisma.ShopSelect;

export const PRODUCT_FIELDS = {
  id: true,
  shopId: true,
  name: true,
  slug: true,
  packagingLabel: true,
  imageUrl: true,
  price: true,
  compareAtPrice: true,
  promoStartsAt: true,
  promoEndsAt: true,
  stockQuantity: true,
  isActive: true,
  shop: { select: SHOP_FIELDS },
} satisfies Prisma.ProductSelect;

/** A block with what it leads to and its zones. */
export const PROMO_TARGET_INCLUDE = {
  zones: { select: { zone: { select: { id: true, name: true, isActive: true } } }, orderBy: { zone: { name: "asc" } } },
  shop: { select: SHOP_FIELDS },
  product: { select: PRODUCT_FIELDS },
} satisfies Prisma.HomePromoInclude;

export type PromoTargetRow = Prisma.HomePromoGetPayload<{ include: typeof PROMO_TARGET_INCLUDE }>;
type ShopRow = NonNullable<PromoTargetRow["shop"]>;
type ProductRow = NonNullable<PromoTargetRow["product"]>;

export const shopHref = (shopSlug: string) => `/main/epiceries/${shopSlug}`;
export const productHref = (shopSlug: string, productSlug: string) => `/main/epiceries/${shopSlug}/produits/${productSlug}`;

/** The shop's listing rule (`LISTED_SHOP`) on an already-loaded row. */
export const isShopListed = (shop: Pick<ShopRow, "status" | "openedAt">) => shop.status === LISTED_SHOP.status && shop.openedAt !== null;

/** The shop a block is about — the product's own, or the chosen one; none for a free link. */
export const targetShop = (row: Pick<PromoTargetRow, "shop" | "product">): ShopRow | null => row.product?.shop ?? row.shop;

/** The target's current page; null for a free link (its `content.href` is the destination). */
export function targetHref(row: Pick<PromoTargetRow, "shop" | "product">): string | null {
  if (row.product) return productHref(row.product.shop.slug, row.product.slug);
  return row.shop ? shopHref(row.shop.slug) : null;
}

/** `price` already below `compareAtPrice`: the percentage off, rounded like the rest of the app. */
const discountPercent = (price: number, compareAtPrice: number) => Math.round((1 - price / compareAtPrice) * 100);

/** Why a product can't headline a block now — null when it can (active, in stock, promotion running). */
export function productUnavailableReason(product: Omit<ProductRow, "shop">, now: Date): HomePromoUnavailableReason | null {
  if (!product.isActive) return "PRODUCT_INACTIVE";
  if (isPromoDisplayable(product, now)) return null;
  if (isPromoRunning(product, now)) return "OUT_OF_STOCK";
  if (product.compareAtPrice == null || product.compareAtPrice <= product.price) return "NO_PROMO";
  return product.promoEndsAt && product.promoEndsAt <= now ? "PROMO_ENDED" : "PROMO_NOT_STARTED";
}

/** Why the block's shop or product can't be shown to customers now; null when it can (and for a free link). */
export function targetUnavailableReason(row: Pick<PromoTargetRow, "shop" | "product">, now: Date): HomePromoUnavailableReason | null {
  const shop = targetShop(row);
  if (!shop) return null;
  if (!isShopListed(shop)) return "SHOP_NOT_LISTED";
  return row.product ? productUnavailableReason(row.product, now) : null;
}

/**
 * NATIONAL: everyone. LOCAL: visitors in the target shop's zone. ZONES:
 * visitors in one of the block's zones. A visitor outside every zone (or with
 * no position: `visitorZoneId` null) only gets the national blocks.
 */
export function isDeliveredTo(row: Pick<PromoTargetRow, "scope" | "zones" | "shop" | "product">, visitorZoneId: string | null): boolean {
  if (row.scope === "NATIONAL") return true;
  if (visitorZoneId === null) return false;
  if (row.scope === "ZONES") return row.zones.some(({ zone }) => zone.id === visitorZoneId);
  return targetShop(row)?.zone?.id === visitorZoneId;
}

/** Same seed, same order (FNV-1a hash → mulberry32 → Fisher-Yates). */
function shuffleWithSeed<T>(items: T[], seed: string): T[] {
  let state = 2166136261;
  for (let index = 0; index < seed.length; index++) state = Math.imul(state ^ seed.charCodeAt(index), 16777619);
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other]!, result[index]!];
  }
  return result;
}

/**
 * The blocks a visitor gets, in the rail's order: target available, visitor
 * inside the diffusion area, at most `HOME_PROMO_MAX_TILES`.
 *
 * - Campaigns (free links) come first, in the admin's order; one without a
 *   valid link isn't shown. They don't count toward the per-shop cap.
 * - Shop and product blocks follow, at most one per shop, so a shop with many
 *   blocks can't crowd out the others. They are shuffled with a seed made of
 *   the Paris day and the visitor's zone: everyone in a zone sees the same
 *   order during the day, and it changes every day, giving each shop its turn.
 *   (Their admin position doesn't matter: only campaigns are ordered by hand.)
 */
export function selectPromosFor<T extends Pick<PromoTargetRow, "kind" | "scope" | "zones" | "shop" | "product"> & { parsed: Pick<HomePromoContent, "href"> }>(
  rows: T[],
  visitor: { zoneId: string | null },
  now: Date
): T[] {
  const shown = rows.filter(
    (row) =>
      targetUnavailableReason(row, now) === null && isDeliveredTo(row, visitor.zoneId) && (row.kind !== "LINK" || homePromoHrefSchema.safeParse(row.parsed.href).success)
  );
  const campaigns = shown.filter((row) => row.kind === "LINK");
  const seed = `${parisDate(now).dateIso}|${visitor.zoneId ?? "national"}`;
  const shopsTaken = new Set<string>();
  const targets = shuffleWithSeed(
    shown.filter((row) => row.kind !== "LINK"),
    seed
  ).filter((row) => {
    const shopId = targetShop(row)?.id;
    if (!shopId) return true;
    if (shopsTaken.has(shopId)) return false;
    shopsTaken.add(shopId);
    return true;
  });
  return [...campaigns, ...targets].slice(0, HOME_PROMO_MAX_TILES);
}

// --- What the responses carry ---

/** What the tile shows today: the product's real prices, the crossed-out one only while its promotion runs. */
export function productCard(product: ProductRow, now: Date): HomePromoProductCard {
  const running = isPromoRunning(product, now);
  const price = effectivePrice(product, now);
  return {
    name: product.name,
    imageUrl: product.imageUrl,
    price,
    compareAtPrice: running ? product.compareAtPrice : null,
    discountPercent: running && product.compareAtPrice != null ? discountPercent(price, product.compareAtPrice) : null,
    shopName: product.shop.name,
    shopSlug: product.shop.slug,
  };
}

export function shopOption(shop: ShopRow): HomePromoShopOption {
  return { id: shop.id, name: shop.name, slug: shop.slug, imageUrl: shop.imageUrl, city: shop.city, zone: shop.zone };
}

export function productOption(product: ProductRow, now: Date): HomePromoProductOption {
  const stored = product.compareAtPrice != null && product.compareAtPrice > product.price ? product.compareAtPrice : null;
  return {
    ...productCard(product, now),
    id: product.id,
    shopId: product.shopId,
    packagingLabel: product.packagingLabel,
    promotion:
      stored === null
        ? null
        : {
            price: product.price,
            compareAtPrice: stored,
            discountPercent: discountPercent(product.price, stored),
            startsAtIso: product.promoStartsAt?.toISOString() ?? null,
            endsAtIso: product.promoEndsAt?.toISOString() ?? null,
          },
    unavailableReason: productUnavailableReason(product, now),
  };
}

/** One block of the public rail: a shop or product block links to its target's current page. */
export function toPublicPromo(row: PromoTargetRow, content: HomePromoContent, now: Date): PublicHomePromo {
  const base = { id: row.id, template: row.template };
  if (row.kind === "SHOP" && row.shop) {
    const { name, slug, imageUrl, city } = row.shop;
    return { ...base, kind: "SHOP", content: { ...content, href: shopHref(slug) }, shop: { name, slug, imageUrl, city } };
  }
  if (row.kind === "PRODUCT" && row.product) {
    return { ...base, kind: "PRODUCT", content: { ...content, href: productHref(row.product.shop.slug, row.product.slug) }, product: productCard(row.product, now) };
  }
  return { ...base, kind: "LINK", content };
}

export function toTargetInfo(row: PromoTargetRow, now: Date): AdminHomePromo["targetInfo"] {
  const shop = targetShop(row);
  const href = targetHref(row);
  if (!shop || !href) return null;
  const unavailableReason = targetUnavailableReason(row, now);
  return { shop: shopOption(shop), product: row.product ? productOption(row.product, now) : null, href, available: unavailableReason === null, unavailableReason };
}

/** The targeting a stored block has — what an edit or a copy of it is validated against. */
export function rowTargeting(row: Pick<PromoTargetRow, "kind" | "shopId" | "productId" | "scope" | "zones">): HomePromoTargeting {
  const target: HomePromoTargeting["target"] =
    row.kind === "SHOP" && row.shopId ? { kind: "SHOP", shopId: row.shopId } : row.kind === "PRODUCT" && row.productId ? { kind: "PRODUCT", productId: row.productId } : { kind: "LINK" };
  const delivery: HomePromoTargeting["delivery"] = row.scope === "ZONES" ? { scope: "ZONES", zoneIds: row.zones.map(({ zone }) => zone.id) } : { scope: row.scope };
  return { target, delivery };
}
