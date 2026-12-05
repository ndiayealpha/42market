import type { DealProduct, StoreDealsSummary } from "@/src/domain/store-deals";
import { shopPromos, toPromoProduct } from "@/src/services/promotions.repository";
import { shopsApi } from "@/src/services/shops.api";

export interface StoreDealsRepository {
  getStoreDeals(): Promise<StoreDealsSummary[]>;
}

/** Every ACTIVE shop with at least one running promotion, from real product rows. */
export const storeDealsRepository: StoreDealsRepository = {
  async getStoreDeals() {
    const now = new Date();
    const shops = await shopsApi.listSummaries();
    const promos = await Promise.all(shops.map((shop) => shopPromos(shop.slug)));
    return shops.flatMap((shop, index) => {
      const products: DealProduct[] = promos[index].map((dto) => ({
        ...toPromoProduct(dto, now),
        dealLabel: dto.isShortDated
          ? { text: "Date courte", tone: "warning" as const }
          : dto.isLowStock
            ? { text: `Plus que ${dto.stockQuantity}`, tone: "danger" as const }
            : undefined,
      }));
      if (products.length === 0) return [];
      const maxDiscountPercent = products.reduce((max, product) => (product.compareAtPrice ? Math.max(max, Math.round((1 - product.price / product.compareAtPrice) * 100)) : max), 0);
      return [
        {
          slug: shop.slug,
          name: shop.name,
          address: shop.city,
          pickupMinutes: shop.pickupMinutes,
          tagline: shop.description,
          promoCount: products.length,
          maxDiscountPercent,
          products,
        },
      ];
    });
  },
};
