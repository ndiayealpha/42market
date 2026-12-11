"use client";

import { useQuery } from "@tanstack/react-query";

import { merchantDashboardRepository } from "@/src/services/merchant-dashboard.repository";
import { merchantStockRepository } from "@/src/services/merchant-stock.repository";

/**
 * Under the "merchant-orders" / "merchant-profile" roots on purpose: a shop
 * switch drops those (`useShopSwitch`), so the dashboard never shows the
 * previous shop's best sellers or rating for a moment.
 */
export function useMerchantTopProducts() {
  const query = useQuery({ queryKey: ["merchant-orders", "top-products"], queryFn: () => merchantDashboardRepository.getTopProducts() });
  return { topProducts: query.data ?? null, isLoading: query.isPending, isError: query.isError, refetch: query.refetch };
}

export function useMerchantReviewsSummary() {
  const query = useQuery({ queryKey: ["merchant-profile", "reviews-summary"], queryFn: () => merchantDashboardRepository.getReviewsSummary() });
  return { reviews: query.data ?? null, isLoading: query.isPending, isError: query.isError, refetch: query.refetch };
}

/** Read-only view of Stocks › Date courte's summary — same query key as `useMerchantAntiGaspi`, so both share one cache entry. */
export function useMerchantAntiGaspiSummary() {
  const query = useQuery({ queryKey: ["merchant-stock", "anti-gaspi"], queryFn: () => merchantStockRepository.getAntiGaspiSummary() });
  return { summary: query.data ?? null, isLoading: query.isPending, isError: query.isError, refetch: query.refetch };
}
