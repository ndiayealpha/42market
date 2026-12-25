"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { homePromoPosition } from "@/src/domain/home-promos";
import { useUserLocationHydrated, useUserLocationState } from "@/src/lib/location/location.store";
import { fetchHomePromos } from "@/src/services/home-promos.repository";

/** The home rail for the visitor's place (rounded to 2 decimals). Waits for the remembered place, so the default city's blocks never flash first. */
export function useHomePromos() {
  const { place } = useUserLocationState();
  const hydrated = useUserLocationHydrated();
  const position = homePromoPosition(place.coordinates);
  const query = useQuery({
    queryKey: ["home-promos", position?.lat ?? null, position?.lng ?? null],
    queryFn: () => fetchHomePromos(position),
    enabled: hydrated,
    staleTime: 60_000,
    // Picking another place keeps the rail on screen until the new one arrives.
    placeholderData: keepPreviousData,
  });
  return { data: query.data, isLoading: query.isPending, isError: query.isError };
}
