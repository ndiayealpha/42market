import type { StoreDetail } from "@/src/domain/store-detail";
import type { BestSeller, Category, LimitedStockItem, Offer } from "@/src/domain/store-merchandising";
import { type ProductDto, productsApi, shopsApi } from "@/src/services/shops.api";

const OFFERS_RAIL_SIZE = 12;
const LIMITED_STOCK_RAIL_SIZE = 8;
const BEST_SELLERS_RAIL_SIZE = 4;

function toOffer(product: ProductDto): Offer {
  const percent = product.compareAtPrice ? Math.round((1 - product.price / product.compareAtPrice) * 100) : 0;
  return {
    kind: "product",
    id: product.slug,
    productId: product.id,
    packagingLabel: product.packagingLabel,
    storeName: product.storeName,
    title: `${product.name} (${product.packagingLabel})`,
    badge: percent > 0 ? `-${percent}%` : "Prix doux",
    price: { amount: product.price, compareAt: product.compareAtPrice ?? undefined },
    image: { src: product.imageUrl ?? undefined, alt: product.name },
  };
}

export interface OffersSummary {
  offers: Offer[];
  totalCount: number;
}

/** One method per resource — swapping a fixture for the real API only touches this file. */
export interface StoreDetailRepository {
  getStore(slug: string): Promise<StoreDetail | null>;
  getCategories(slug: string): Promise<Category[]>;
  getOffers(slug: string): Promise<OffersSummary>;
  getLimitedStock(slug: string): Promise<LimitedStockItem[]>;
  getBestSellers(slug: string): Promise<BestSeller[]>;
}

/**
 * The store, its aisles and the three product rails (offers, limited stock,
 * best-sellers) all come from the database — an unknown or not-yet-
 * activated slug resolves to `null` → the page's `notFound()`. Nothing
 * here is a fixture (the former sponsored-parcel and promo-banner blocks
 * were fixtures with dead links, and are gone).
 */
export const storeDetailRepository: StoreDetailRepository = {
  getStore: (slug) => shopsApi.get(slug),
  getCategories: (slug) => shopsApi.getCategories(slug),
  /** The shop's running promotions (`compareAtPrice` above the price, inside its window). */
  async getOffers(slug) {
    const page = await productsApi.listShopProducts(slug, { filter: "promo", pageSize: OFFERS_RAIL_SIZE });
    return {
      offers: page.products.map(toOffer),
      totalCount: page.totalCount,
    };
  },
  /** In stock but at/under the shop's own alert threshold. */
  async getLimitedStock(slug) {
    const page = await productsApi.listShopProducts(slug, { filter: "low-stock", pageSize: LIMITED_STOCK_RAIL_SIZE });
    return page.products.map((product) => ({
      id: product.slug,
      productId: product.id,
      storeName: product.storeName,
      name: product.name,
      subtitle: product.packagingLabel,
      price: product.price,
      status: "in-stock" as const,
      remaining: product.stockQuantity,
      image: { src: product.imageUrl ?? undefined, alt: product.name },
    }));
  },
  /** Ranked by units really ordered (refused orders excluded) — see apps/api CatalogService. */
  async getBestSellers(slug) {
    const ranked = await productsApi.getBestSellers(slug, BEST_SELLERS_RAIL_SIZE);
    return ranked.map(({ rank, product }) => ({
      id: product.slug,
      productId: product.id,
      storeName: product.storeName,
      rank,
      name: product.name,
      price: product.price,
      unitLabel: product.packagingLabel,
      image: { src: product.imageUrl ?? undefined, alt: product.name },
    }));
  },
};
