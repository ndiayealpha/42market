"use client";

import { useMemo } from "react";

import { storesNear } from "@/src/domain/store-listing";
import { useAllStores } from "@/src/hooks/useAllStores";
import { useUserLocationHydrated, useUserLocationState } from "@/src/lib/location/location.store";

/**
 * The shops within the header's radius of the visitor's place, with real
 * distances from it — the one rule every discovery page (home, épiceries,
 * nouveautés, bons plans, recherche) filters on, so a visitor in Rennes is
 * never offered a Saint-Étienne shop. `bySlug` looks a shop up by its slug.
 * Stays `isLoading` until the persisted place is read back, so the default
 * place never flashes its shops before the visitor's own one.
 */
export function useNearbyStores() {
  const { stores, isLoading: storesLoading, isError } = useAllStores();
  const { place, radiusKm } = useUserLocationState();
  const hydrated = useUserLocationHydrated();
  const isLoading = storesLoading || !hydrated;
  const nearby = useMemo(() => storesNear(stores, place.coordinates, radiusKm), [stores, place.coordinates, radiusKm]);
  const bySlug = useMemo(() => new Map(nearby.map((store) => [store.id, store])), [nearby]);
  return { nearby, bySlug, place, radiusKm, isLoading, isError };
}
