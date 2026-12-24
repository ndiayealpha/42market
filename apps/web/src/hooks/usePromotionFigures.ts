"use client";

import { useQuery } from "@tanstack/react-query";

import { productsApi } from "@/src/services/shops.api";

/**
 * Running promo count + best discount (SQL figures, no product rows).
 * `shopSlugs` restricts them to those shops (e.g. the nearby ones); omit it for
 * the whole network. The key sorts the slugs so the order never refetches.
 */
export function usePromotionFigures(shopSlugs?: readonly string[], options: { enabled?: boolean } = {}) {
  const key = shopSlugs ? [...shopSlugs].sort().join(",") : "*";
  const query = useQuery({
    queryKey: ["promotion-figures", key],
    queryFn: () => productsApi.promotionFigures(shopSlugs),
    enabled: options.enabled ?? true,
  });
  return {
    promoCount: query.data?.promoCount ?? 0,
    maxDiscountPercent: query.data?.maxDiscountPercent ?? 0,
    isLoading: query.isPending,
    isError: query.isError,
  };
}
