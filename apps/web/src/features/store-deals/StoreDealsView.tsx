"use client";

import { useRouter, useSearchParams } from "next/navigation";

import type { LoyaltyTier } from "@/src/domain/profile";
import { parseStoreListingOrigins } from "@/src/domain/store-listing";
import { assembleDealsBlocks, filterDealsByMinDiscount, hasPurchasablePromo, rankStoresByMaxDiscount } from "@/src/domain/store-deals";
import { countStoreOrigins, filterStoresByOrigins, limitOriginOptions } from "@/src/domain/store-origins";
import { useNearbyStores } from "@/src/hooks/useNearbyStores";
import { useStoreDeals } from "@/src/hooks/useStoreDeals";
import { buildLoginUrl, routes } from "@/src/lib/routing/routes";

import { countDealsByType, filterStoresByDealType, parseDealType, type DealType } from "./deal-types";
import { StoreDealsTemplate } from "./StoreDealsTemplate";

/** How many origins the left rail lists (the Figma lists 5; the checked ones always stay). */
const RAIL_ORIGINS_LIMIT = 8;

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
 * (flash / anti-gaspi) and `?origine=` (the shops' own product origins),
 * assembles the typed block list and hands it to the pure `StoreDealsTemplate`.
 */
export function StoreDealsView({ isAuthenticated, loyaltyTier, minDiscountPercent = 0 }: StoreDealsViewProps) {
  const { stores: allStores, isLoading: dealsLoading, isError: dealsError, refetch } = useStoreDeals();
  const nearbyStores = useNearbyStores();
  const isLoading = dealsLoading || nearbyStores.isLoading;
  const isError = dealsError || nearbyStores.isError;
  const stores = allStores.filter((store) => nearbyStores.bySlug.has(store.slug));
  const searchParams = useSearchParams();
  const router = useRouter();
  const activeType = parseDealType(searchParams.get("type"));

  const thresholdStores = minDiscountPercent > 0 ? filterDealsByMinDiscount(stores, minDiscountPercent) : stores;
  const originsOf = (slug: string) => nearbyStores.bySlug.get(slug)?.origins;
  // The origins offered are the shops' that have a deal to buy (the rail's "Épiceries participantes").
  const originOptions = countStoreOrigins(thresholdStores.filter(hasPurchasablePromo).flatMap((store) => nearbyStores.bySlug.get(store.slug) ?? []));
  const selectedOrigins = parseStoreListingOrigins(searchParams.get("origine") ?? undefined, originOptions.map((option) => option.origin));
  const originStores = filterStoresByOrigins(thresholdStores, selectedOrigins, originsOf);
  const rankedStores = rankStoresByMaxDiscount(filterStoresByDealType(originStores, activeType));
  const blocks = assembleDealsBlocks(rankedStores, loyaltyTier);
  const loyaltyCtaHref = isAuthenticated ? routes.main.profile : buildLoginUrl(routes.main.bonsPlans);

  const pageHref = (type: DealType, origins: string[]) => {
    const params = new URLSearchParams();
    if (minDiscountPercent > 0) params.set("remise", String(minDiscountPercent));
    if (type !== "all") params.set("type", type);
    if (origins.length > 0) params.set("origine", origins.join(","));
    const query = params.toString();
    return query ? `${routes.main.bonsPlans}?${query}` : routes.main.bonsPlans;
  };

  return (
    <StoreDealsTemplate
      blocks={blocks}
      loyaltyCtaHref={loyaltyCtaHref}
      activeType={activeType}
      typeCounts={countDealsByType(originStores)}
      typeHref={(type) => pageHref(type, selectedOrigins)}
      origins={limitOriginOptions(originOptions, RAIL_ORIGINS_LIMIT, selectedOrigins)}
      selectedOrigins={selectedOrigins}
      onOriginsChange={(origins) => router.replace(pageHref(activeType, origins), { scroll: false })}
      place={nearbyStores.place}
      radiusKm={nearbyStores.radiusKm}
      noShopNearby={!isLoading && !isError && nearbyStores.nearby.length === 0}
      isLoading={isLoading}
      isError={isError}
      onRetry={refetch}
    />
  );
}
