"use client";

import { useSearchParams } from "next/navigation";

import type { LoyaltyTier } from "@/src/domain/profile";
import { assembleDealsBlocks, filterDealsByMinDiscount, rankStoresByMaxDiscount } from "@/src/domain/store-deals";
import { useNearbyStores } from "@/src/hooks/useNearbyStores";
import { useStoreDeals } from "@/src/hooks/useStoreDeals";
import { buildLoginUrl, routes } from "@/src/lib/routing/routes";

import { countDealsByType, filterStoresByDealType, parseDealType, type DealType } from "./deal-types";
import { StoreDealsTemplate } from "./StoreDealsTemplate";

export interface StoreDealsViewProps {
  isAuthenticated: boolean;
  loyaltyTier: LoyaltyTier;
  /** From a promo banner's own `?remise=` link (0 = no filter) — see `parseMinDiscountPercent`. */
  minDiscountPercent?: number;
}

/**
 * Thin container: wires the store-deals query, keeps the shops within the
 * header's radius of the visitor's place (`useNearbyStores`, same rule as the
 * home), applies the `?remise=` threshold and the left rail's `?type=`
 * (flash / anti-gaspi), assembles the typed block list and hands it to the
 * pure `StoreDealsTemplate`.
 */
export function StoreDealsView({ isAuthenticated, loyaltyTier, minDiscountPercent = 0 }: StoreDealsViewProps) {
  const { stores: allStores, isLoading: dealsLoading, isError: dealsError, refetch } = useStoreDeals();
  const nearbyStores = useNearbyStores();
  const isLoading = dealsLoading || nearbyStores.isLoading;
  const isError = dealsError || nearbyStores.isError;
  const stores = allStores.filter((store) => nearbyStores.bySlug.has(store.slug));
  const searchParams = useSearchParams();
  const activeType = parseDealType(searchParams.get("type"));

  const thresholdStores = minDiscountPercent > 0 ? filterDealsByMinDiscount(stores, minDiscountPercent) : stores;
  const rankedStores = rankStoresByMaxDiscount(filterStoresByDealType(thresholdStores, activeType));
  const blocks = assembleDealsBlocks(rankedStores, loyaltyTier);
  const loyaltyCtaHref = isAuthenticated ? routes.main.profile : buildLoginUrl(routes.main.bonsPlans);

  const typeHref = (type: DealType) => {
    const params = new URLSearchParams();
    if (minDiscountPercent > 0) params.set("remise", String(minDiscountPercent));
    if (type !== "all") params.set("type", type);
    const query = params.toString();
    return query ? `${routes.main.bonsPlans}?${query}` : routes.main.bonsPlans;
  };

  return (
    <StoreDealsTemplate
      blocks={blocks}
      loyaltyCtaHref={loyaltyCtaHref}
      activeType={activeType}
      typeCounts={countDealsByType(thresholdStores)}
      typeHref={typeHref}
      place={nearbyStores.place}
      radiusKm={nearbyStores.radiusKm}
      noShopNearby={!isLoading && !isError && nearbyStores.nearby.length === 0}
      isLoading={isLoading}
      isError={isError}
      onRetry={refetch}
    />
  );
}
