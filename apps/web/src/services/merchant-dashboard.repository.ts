import type { MerchantReviewsPageResponse, MerchantTopProductsResponse } from "@42markets/contracts";

import type { MerchantReviewsSummary, MerchantTopProduct } from "@/src/domain/merchant-dashboard";
import { merchantApi } from "@/src/lib/backend/merchant-api";

export interface MerchantDashboardRepository {
  getTopProducts(): Promise<{ days: number; products: MerchantTopProduct[] }>;
  getReviewsSummary(): Promise<MerchantReviewsSummary>;
}

/** The dashboard's extra figures (`/api/merchant/*` → apps/api), beside the stats/stock/profile queries the other screens share. */
export const merchantDashboardRepository: MerchantDashboardRepository = {
  async getTopProducts() {
    const data = await merchantApi<MerchantTopProductsResponse>("top-products");
    return {
      days: data.days,
      products: data.products.map((product) => ({
        rank: product.rank,
        productId: product.productId,
        name: product.name,
        packagingLabel: product.packagingLabel,
        image: { src: product.imageUrl ?? undefined, alt: product.name },
        unitsSold: product.unitsSold,
      })),
    };
  },

  /** One-row page of the reviews list: only its aggregate header (rating, counts) is used. */
  async getReviewsSummary() {
    const page = await merchantApi<MerchantReviewsPageResponse>("reviews?limit=1");
    return { rating: page.rating, reviewCount: page.reviewCount, unansweredCount: page.unansweredCount };
  },
};
