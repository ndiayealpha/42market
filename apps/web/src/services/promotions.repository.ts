import type { FlashSale, PromoCategorySectionData, PromoFilterType, PromoProduct, PromoScopeOption, StorePromoSummary } from "@/src/domain/promotions";
import { matchesPromoFilter } from "@/src/domain/promotions";
import { type ProductDto, productsApi, type ShopSummaryDto, shopDistanceMeters, shopsApi, toCatalogProduct } from "@/src/services/shops.api";

export interface FeaturedPromoSummary {
  products: PromoProduct[];
  totalCount: number;
}

export interface StorePromoListSummary {
  stores: StorePromoSummary[];
  openForExpressPickupCount: number;
}

export interface PromotionsRepository {
  getFlashSale(storeSlug: string): Promise<FlashSale | null>;
  getFeaturedPromoProducts(storeSlug: string, type: PromoFilterType): Promise<FeaturedPromoSummary>;
  /** `storeSlugs` is the selected multi-store scope; `type` is the active promo-type filter chip — both are URL-driven, not client-side filtering (rule 12). */
  getPromoCategorySections(storeSlug: string, storeSlugs: string[], type: PromoFilterType): Promise<PromoCategorySectionData[]>;
  getStorePromos(): Promise<StorePromoListSummary>;
  getScopeOptions(): Promise<PromoScopeOption[]>;
}

const FLASH_WINDOW_MS = 24 * 60 * 60 * 1000;
const FEATURED_LIMIT = 8;
/** A shop that prepares an order this fast counts as "open for express pickup". */
const EXPRESS_PICKUP_MAX_MINUTES = 15;

const isFlash = (product: ProductDto, now: Date) =>
  product.promoEndsAtIso !== null && new Date(product.promoEndsAtIso).getTime() - now.getTime() <= FLASH_WINDOW_MS;

/**
 * A running promotion as the promo cards show it. Classification is
 * derived from real fields only: short-dated → "Anti-gaspi", ending within
 * 24h → flash sale, otherwise the real discount percentage. Multi-buy
 * offers ("3 pour 5 €") aren't modelled, so that filter is honestly empty.
 */
export function toPromoProduct(dto: ProductDto, now: Date): PromoProduct {
  const percent = dto.compareAtPrice ? Math.round((1 - dto.price / dto.compareAtPrice) * 100) : 0;
  return {
    ...toCatalogProduct(dto),
    badge: dto.isShortDated ? { kind: "label", text: "Anti-gaspi" } : { kind: "percent", percent },
    isFlashSale: isFlash(dto, now),
  };
}

export async function shopPromos(slug: string): Promise<ProductDto[]> {
  const page = await productsApi.listShopProducts(slug, { filter: "promo", pageSize: 100 });
  return page.products;
}

/** One shop: its own listing; several (a multi-store scope): one `promotions/by-shop` request instead of one per shop. */
async function promosOf(slugs: string[]): Promise<ProductDto[][]> {
  if (slugs.length === 1) return [await shopPromos(slugs[0])];
  const bySlug = new Map((await productsApi.promotionsByShop()).map((entry) => [entry.shopSlug, entry.products]));
  return slugs.map((slug) => bySlug.get(slug) ?? []);
}

/** Per shop: a sample of its promos (best sellers first) plus its real totals from the API. */
interface ShopPromos {
  products: ProductDto[];
  totalCount: number;
  maxDiscountPercent: number;
}

const NO_PROMOS: ShopPromos = { products: [], totalCount: 0, maxDiscountPercent: 0 };
/** The store-promo cards show 3 top products and 3 aisle tags — a dozen is plenty for both. */
const STORE_CARD_PER_SHOP = 12;

function toStorePromoSummary(shop: ShopSummaryDto, { products: promos, totalCount, maxDiscountPercent: best }: ShopPromos): StorePromoSummary {
  return {
    slug: shop.slug,
    name: shop.name,
    address: shop.city,
    storeKindLabel: "Épicerie indépendante",
    rating: { average: shop.rating, reviewCount: shop.reviewCount },
    image: { src: shop.image.url ?? undefined, alt: shop.name },
    pickupMinutes: shop.pickupMinutes,
    discountLabel: best > 0 ? `Jusqu'à -${best}%` : "Pas de promotion en cours",
    itemsOnPromoCount: totalCount,
    productTags: [...new Set(promos.map((product) => product.aisleLabel))].slice(0, 3),
    distanceMeters: shopDistanceMeters(shop),
    description: shop.description,
    openingHours: shop.openingHours,
    trustLabel: shop.reviewCount > 0 ? `${shop.reviewCount} avis clients` : "Nouvelle épicerie",
    deliversToHome: false,
    topProducts: promos.slice(0, 3).map((product) => ({
      id: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price,
      image: { src: product.imageUrl ?? undefined, alt: product.name },
    })),
  };
}

/** Every promotion here is a real product row (`compareAtPrice` above `price`, inside its window). */
export const promotionsRepository: PromotionsRepository = {
  /** The soonest-ending flash promotion of the shop, if any ends within 24h. */
  async getFlashSale(storeSlug) {
    const now = new Date();
    const ends = (await shopPromos(storeSlug)).filter((product) => isFlash(product, now)).map((product) => product.promoEndsAtIso as string);
    return ends.length > 0 ? { endsAtIso: ends.sort()[0] } : null;
  },

  async getFeaturedPromoProducts(storeSlug, type) {
    const now = new Date();
    const products = (await shopPromos(storeSlug)).map((product) => toPromoProduct(product, now)).filter((product) => matchesPromoFilter(product, type));
    return { products: products.slice(0, FEATURED_LIMIT), totalCount: products.length };
  },

  async getPromoCategorySections(storeSlug, storeSlugs, type) {
    const now = new Date();
    const scope = storeSlugs.length > 0 ? storeSlugs : [storeSlug];
    const [promoLists, aisles] = await Promise.all([promosOf(scope), shopsApi.getCategories(storeSlug)]);
    const products = promoLists.flat().map((product) => toPromoProduct(product, now)).filter((product) => matchesPromoFilter(product, type));

    const sections = new Map<string, PromoProduct[]>();
    for (const product of products) sections.set(product.aisleSlug, [...(sections.get(product.aisleSlug) ?? []), product]);
    return [...sections.entries()].map(([aisleSlug, aisleProducts]) => {
      const aisle = aisles.find((candidate) => candidate.id === aisleSlug);
      return {
        aisleSlug,
        title: aisle?.promoSectionTitle ?? aisle?.label ?? aisleSlug,
        chipLabel: aisle?.label ?? aisleSlug,
        subtitle: `${aisleProducts.length} produit${aisleProducts.length > 1 ? "s" : ""} en promotion`,
        totalCount: aisleProducts.length,
        products: aisleProducts,
      };
    });
  },

  async getStorePromos() {
    const [shops, promotions] = await Promise.all([shopsApi.listSummaries(), productsApi.promotionsByShop(STORE_CARD_PER_SHOP)]);
    const promosBySlug = new Map(promotions.map((entry) => [entry.shopSlug, entry]));
    return {
      stores: shops.map((shop) => toStorePromoSummary(shop, promosBySlug.get(shop.slug) ?? NO_PROMOS)),
      openForExpressPickupCount: shops.filter((shop) => shop.pickupMinutes <= EXPRESS_PICKUP_MAX_MINUTES).length,
    };
  },

  async getScopeOptions() {
    return (await shopsApi.listSummaries()).map((shop) => ({ slug: shop.slug, name: shop.name }));
  },
};
