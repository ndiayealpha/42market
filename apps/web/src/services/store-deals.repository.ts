import type { DealProduct, StoreDealsSummary } from "@/src/domain/store-deals";
import { toPromoProduct } from "@/src/services/promotions.repository";
import { productsApi, shopsApi } from "@/src/services/shops.api";

/**
 * Products loaded per shop for the "Bons plans par épiceries" rail (best
 * sellers first) — the rail scrolls, and "Voir tout (n)" leads to the shop's
 * own deals page for the rest. The counts and the best discount are the
 * shop's real totals from the API, not this sample.
 */
export const DEALS_RAIL_PER_SHOP = 24;

export interface StoreDealsRepository {
  getStoreDeals(): Promise<StoreDealsSummary[]>;
}

/**
 * Every ACTIVE shop with at least one running promotion, from real product
 * rows — two requests whatever the number of shops (the summaries and
 * `promotions/by-shop`), not one per shop: that burnt the API's per-IP rate
 * limit after a few pages.
 */
export const storeDealsRepository: StoreDealsRepository = {
  async getStoreDeals() {
    const now = new Date();
    const [shops, promotions] = await Promise.all([shopsApi.listSummaries(), productsApi.promotionsByShop(DEALS_RAIL_PER_SHOP)]);
    const promosBySlug = new Map(promotions.map((entry) => [entry.shopSlug, entry]));
    return shops.flatMap((shop) => {
      const entry = promosBySlug.get(shop.slug);
      const products: DealProduct[] = (entry?.products ?? []).map((dto) => ({
        ...toPromoProduct(dto, now),
        dealLabel: dto.isShortDated
          ? { text: "Date courte", tone: "warning" as const }
          : dto.isLowStock
            ? { text: `Plus que ${dto.stockQuantity}`, tone: "danger" as const }
            : undefined,
      }));
      if (!entry || products.length === 0) return [];
      return [
        {
          slug: shop.slug,
          name: shop.name,
          address: shop.city,
          pickupMinutes: shop.pickupMinutes,
          tagline: shop.description,
          promoCount: entry.totalCount,
          maxDiscountPercent: entry.maxDiscountPercent,
          products,
        },
      ];
    });
  },
};
