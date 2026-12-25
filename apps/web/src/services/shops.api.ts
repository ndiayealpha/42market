import type { ProductDto, ProductsPageDto, ProductsQuery, ProductSearchQuery, PromotionFiguresDto, PromotionsByShopDto, ShopCategoryDto, ShopDetailDto, ShopSummaryDto } from "@42markets/contracts";

import type { Product } from "@/src/domain/catalog";
import { getDistanceMeters } from "@/src/domain/geolocation";
import type { Store } from "@/src/domain/store";
import { getStoreStatus, type StoreDetail } from "@/src/domain/store-detail";
import type { Category } from "@/src/domain/store-merchandising";
import { publicApiUrl } from "@/src/lib/backend/public-fetch";
import { routes } from "@/src/lib/routing/routes";
import { DEFAULT_PLACE } from "@/src/domain/user-location";

/** Shown when a shop has no photo yet — the brand mark, letterboxed rather than cropped. */
const PLACEHOLDER_IMAGE = { src: "/logo-mark.svg", fit: "contain" as const };

async function getJson<T>(path: string): Promise<T | null> {
  const response = await fetch(publicApiUrl(path), { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GET ${path} failed with ${response.status}`);
  const json: { data: T } = await response.json();
  return json.data;
}

/**
 * The API measures from the centre of the shop's zone and says null for a shop
 * not placed in one yet. Screens replace this with the distance from the
 * visitor's own place (`withComputedDistance`); it only stands in until then,
 * so without a zone it falls back to the header's default place — never a gap.
 */
export function shopDistanceMeters(shop: Pick<ShopSummaryDto, "distanceMeters" | "coordinates">): number {
  return shop.distanceMeters ?? Math.round(getDistanceMeters(DEFAULT_PLACE.coordinates, shop.coordinates));
}

export function toStore(shop: ShopSummaryDto, now: Date): Store {
  return {
    id: shop.slug,
    href: routes.main.epicerieDetail(shop.slug),
    name: shop.name,
    image: shop.image.url ? { src: shop.image.url, alt: shop.name, fit: shop.image.fit } : { ...PLACEHOLDER_IMAGE, alt: shop.name },
    rating: shop.rating,
    distanceMeters: shopDistanceMeters(shop),
    coordinates: shop.coordinates,
    status: getStoreStatus(shop.openingHours, now),
    description: shop.description,
    pickupMinutes: shop.pickupMinutes,
    promo: shop.promo ? { label: shop.promo.label, icon: shop.promo.icon ?? undefined, tone: shop.promo.tone } : undefined,
    neighborhood: shop.neighborhood ?? "",
    city: shop.city,
    acceptsOrders: shop.acceptsOrders,
    services: shop.services,
    origins: shop.origins,
  };
}

export function toStoreDetail(shop: ShopDetailDto): StoreDetail {
  return {
    id: shop.slug,
    name: shop.name,
    isIndependent: shop.isIndependent,
    rating: { average: shop.rating, reviewCount: shop.reviewCount },
    coordinates: shop.coordinates,
    phone: shop.phone ?? undefined,
    address: shop.address ? { street: shop.address.street, city: shop.address.city } : undefined,
    openingHours: shop.openingHours,
    image: shop.image.url ? { src: shop.image.url, alt: shop.name, fit: shop.image.fit } : { alt: shop.name, fit: "contain" },
    acceptsOrders: shop.acceptsOrders,
    pickupMinutes: shop.pickupMinutes,
  };
}

export function toCategory(shopSlug: string, category: ShopCategoryDto): Category {
  return {
    id: category.slug,
    label: category.label,
    hint: category.hint,
    promoSectionTitle: category.promoSectionTitle ?? undefined,
    variant: category.variant,
    href: category.variant === "deals" ? routes.main.epicerieBonsPlans(shopSlug) : routes.main.epicerieRayon(shopSlug, category.slug),
    image: { src: category.imageUrl ?? undefined, alt: category.label },
    subcategories: category.subcategories ?? [],
  };
}

/** `GET /shops*` on apps/api — every ACTIVE épicerie lives in the `shops` table now, none are hard-coded. Works from Server and Client Components alike (see `publicApiUrl`). */
export type { ProductDto, ShopSummaryDto } from "@42markets/contracts";

/**
 * The public shop list is the same for every visitor and several screens load
 * it at once (home stores, deals, promotions, new arrivals, search): in the
 * browser one `GET /shops` is shared by every caller for a short while — the
 * concurrent ones reuse the request in flight. Never on the server (no state
 * shared between requests there); a failed request is not kept.
 */
const SHOP_SUMMARIES_TTL_MS = 30_000;
let sharedSummaries: { promise: Promise<ShopSummaryDto[]>; at: number } | null = null;

async function fetchSummaries(): Promise<ShopSummaryDto[]> {
  const data = await getJson<{ shops: ShopSummaryDto[] }>("/shops");
  return data?.shops ?? [];
}

function loadSummaries(): Promise<ShopSummaryDto[]> {
  if (typeof window === "undefined") return fetchSummaries();
  if (sharedSummaries && Date.now() - sharedSummaries.at < SHOP_SUMMARIES_TTL_MS) return sharedSummaries.promise;
  const entry = { promise: fetchSummaries(), at: Date.now() };
  sharedSummaries = entry;
  entry.promise.catch(() => {
    if (sharedSummaries === entry) sharedSummaries = null;
  });
  return entry.promise;
}

/** Tests only: forget the shared shop list. */
export function resetSharedShopSummaries(): void {
  sharedSummaries = null;
}

export const shopsApi = {
  /** Raw summaries (opening hours, promo, coordinates…) for screens that need more than a `Store` card. */
  async listSummaries(): Promise<ShopSummaryDto[]> {
    return loadSummaries();
  },

  async list(): Promise<Store[]> {
    const now = new Date();
    return (await loadSummaries()).map((shop) => toStore(shop, now));
  },

  async get(slug: string): Promise<StoreDetail | null> {
    const data = await getJson<{ shop: ShopDetailDto }>(`/shops/${encodeURIComponent(slug)}`);
    return data ? toStoreDetail(data.shop) : null;
  },

  async getCategories(slug: string): Promise<Category[]> {
    const data = await getJson<{ categories: ShopCategoryDto[] }>(`/shops/${encodeURIComponent(slug)}/categories`);
    return (data?.categories ?? []).map((category) => toCategory(slug, category));
  },
};

// ── Products (public catalog) ────────────────────────────────────────────────

export function toCatalogProduct(dto: ProductDto): Product {
  return {
    id: dto.id,
    slug: dto.slug,
    name: dto.name,
    packagingLabel: dto.packagingLabel,
    price: dto.price,
    compareAtPrice: dto.compareAtPrice ?? undefined,
    image: { src: dto.imageUrl ?? undefined, alt: dto.name },
    tag: dto.tag ?? undefined,
    isOutOfStock: dto.isOutOfStock,
    stockQuantity: dto.stockQuantity,
    isNew: dto.isNew,
    origin: dto.origin ?? undefined,
    aisleSlug: dto.aisleSlug,
    storeSlug: dto.storeSlug,
    storeName: dto.storeName,
  };
}

export const productsApi = {
  async listShopProducts(
    shopSlug: string,
    query: Partial<ProductsQuery>
  ): Promise<ProductsPageDto> {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) if (value !== undefined) params.set(key, String(value));
    const data = await getJson<ProductsPageDto>(`/shops/${encodeURIComponent(shopSlug)}/products?${params}`);
    return data ?? { products: [], page: query.page ?? 1, pageSize: query.pageSize ?? 24, totalCount: 0 };
  },

  async getProduct(shopSlug: string, productSlug: string): Promise<{ product: ProductDto; similar: ProductDto[] } | null> {
    return getJson(`/shops/${encodeURIComponent(shopSlug)}/products/${encodeURIComponent(productSlug)}`);
  },

  async getBestSellers(shopSlug: string, limit = 4): Promise<Array<{ rank: number; product: ProductDto }>> {
    const data = await getJson<{ bestSellers: Array<{ rank: number; product: ProductDto }> }>(`/shops/${encodeURIComponent(shopSlug)}/best-sellers?limit=${limit}`);
    return data?.bestSellers ?? [];
  },

  /** Every listed shop's running promotions in ONE request (only shops that have some) — never one call per shop. */
  async promotionsByShop(perShop = 100): Promise<PromotionsByShopDto["shops"]> {
    const data = await getJson<PromotionsByShopDto>(`/promotions/by-shop?perShop=${perShop}`);
    return data?.shops ?? [];
  },

  /**
   * Home figures only (running promo count + best discount) computed in SQL —
   * no product rows. `shops` restricts them to these slugs (the nearby shops);
   * an empty list means "none" and skips the request.
   */
  async promotionFigures(shops?: readonly string[]): Promise<PromotionFiguresDto> {
    if (shops && shops.length === 0) return { promoCount: 0, maxDiscountPercent: 0 };
    const query = shops ? `?shops=${encodeURIComponent(shops.join(","))}` : "";
    const data = await getJson<PromotionFiguresDto>(`/promotions/figures${query}`);
    return data ?? { promoCount: 0, maxDiscountPercent: 0 };
  },

  /** `ids` and `shops` (slugs) are comma-separated on the wire (the API splits them). `perShop` (with `filter: "promo"`): best discounts first, at most that many per shop. */
  async search(query: { q?: string; ids?: string; filter?: ProductSearchQuery["filter"]; shops?: string; limit?: number; perShop?: number }): Promise<ProductDto[]> {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== "") params.set(key, String(value));
    const data = await getJson<{ products: ProductDto[] }>(`/products?${params}`);
    return data?.products ?? [];
  },
};
