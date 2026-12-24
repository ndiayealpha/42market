"use client";

import { useMemo } from "react";

import { getDistanceMeters } from "@/src/domain/geolocation";
import { storeOutOfReach, type StoreOutOfReach } from "@/src/domain/store-reach";
import { useAllStores } from "@/src/hooks/useAllStores";
import { useUserLocationHydrated, useUserLocationState } from "@/src/lib/location/location.store";

/** The shop's distance when it lies beyond the header's radius — null while unknown (place not loaded yet, shop not listed) or within reach. */
export function useStoreReach(storeSlug: string | null | undefined): StoreOutOfReach | null {
  const { stores } = useAllStores();
  const { place, radiusKm } = useUserLocationState();
  const hydrated = useUserLocationHydrated();
  return useMemo(() => {
    if (!hydrated || !storeSlug) return null;
    const store = stores.find((candidate) => candidate.id === storeSlug);
    return store ? storeOutOfReach(place, radiusKm, store.coordinates) : null;
  }, [hydrated, storeSlug, stores, place, radiusKm]);
}

/** The shop's real distance from the visitor's chosen place, in meters — null while unknown (place not loaded yet, shop not listed). */
export function useStoreDistanceMeters(storeSlug: string | null | undefined): number | null {
  const { stores } = useAllStores();
  const { place } = useUserLocationState();
  const hydrated = useUserLocationHydrated();
  return useMemo(() => {
    if (!hydrated || !storeSlug) return null;
    const store = stores.find((candidate) => candidate.id === storeSlug);
    return store ? Math.round(getDistanceMeters(place.coordinates, store.coordinates)) : null;
  }, [hydrated, storeSlug, stores, place.coordinates]);
}
