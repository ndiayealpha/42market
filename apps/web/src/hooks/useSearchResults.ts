"use client";

import { useQuery } from "@tanstack/react-query";

import type { SearchFiltersState } from "@/src/domain/search";
import { usePickupTime } from "@/src/hooks/usePickupTime";
import { useUserLocationHydrated, useUserLocationState } from "@/src/lib/location/location.store";
import { searchRepository } from "@/src/services/search.repository";

/** Thin `useQuery` wrapper, same shape as the rest of the repo's data hooks — key includes every filter and the header's place/radius, so a new URL state or a new place always refetches. */
export function useSearchResults(query: string, filters: SearchFiltersState) {
  const { place, radiusKm } = useUserLocationState();
  const { latitude, longitude } = place.coordinates;
  const pickupTime = usePickupTime();
  // Not before the persisted place is read back: never search (and show) the default city's shops first.
  const hydrated = useUserLocationHydrated();
  const result = useQuery({
    enabled: hydrated,
    queryKey: ["search", query, filters.promoOnly, filters.storeSlug, filters.sort, latitude, longitude, radiusKm, pickupTime],
    queryFn: () => searchRepository.search(query, filters, { coordinates: { latitude, longitude }, radiusKm, pickupTime }),
  });

  return {
    summary: result.data,
    isLoading: result.isPending,
    isError: result.isError,
    refetch: result.refetch,
  };
}
