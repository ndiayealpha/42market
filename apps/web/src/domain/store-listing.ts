import type { Coordinates } from "@/src/domain/geolocation";
import { getDistanceMeters } from "@/src/domain/geolocation";
import type { Store } from "@/src/domain/store";

/** Below this, a store counts as "Retrait < 15 min" for the quick-pickup toggle. */
export const QUICK_PICKUP_MAX_MINUTES = 15;

export type StoreListingSort = "distance" | "rating" | "pickup";

export const STORE_LISTING_SORT_OPTIONS: { value: StoreListingSort; label: string }[] = [
  { value: "distance", label: "Distance (la plus proche)" },
  { value: "rating", label: "Note (la plus élevée)" },
  { value: "pickup", label: "Retrait (le plus rapide)" },
];

export interface StoreListingFilters {
  /** `null` = "Tous les quartiers". */
  neighborhood: string | null;
  openNow: boolean;
  quickPickup: boolean;
  activePromosOnly: boolean;
}

export const DEFAULT_STORE_LISTING_FILTERS: StoreListingFilters = {
  neighborhood: null,
  openNow: false,
  quickPickup: false,
  activePromosOnly: false,
};

/** Validates a `?tri=` URL param, same convention as `parsePromoFilterType`. */
export function parseStoreListingSort(value: string | string[] | undefined): StoreListingSort {
  const candidates: StoreListingSort[] = ["distance", "rating", "pickup"];
  return candidates.includes(value as StoreListingSort) ? (value as StoreListingSort) : "distance";
}

/** Validates a `?quartier=` URL param against the neighborhoods actually present — an unknown or stale value falls back to "tous les quartiers" rather than silently filtering to nothing. */
export function parseStoreListingNeighborhood(value: string | string[] | undefined, availableNeighborhoods: string[]): string | null {
  return typeof value === "string" && availableNeighborhoods.includes(value) ? value : null;
}

/** "true"/"1" → on, anything else → off — the 3 boolean toggle params (`ouvert`, `retrait`, `promos`). */
export function parseStoreListingToggle(value: string | string[] | undefined): boolean {
  return value === "true" || value === "1";
}

/** Distinct neighborhoods across every store, sorted for a stable `<select>` order. */
export function getStoreNeighborhoods(stores: Store[]): string[] {
  return Array.from(new Set(stores.map((store) => store.neighborhood).filter(Boolean))).sort((a, b) => a.localeCompare(b, "fr"));
}

export function filterStores(stores: Store[], filters: StoreListingFilters): Store[] {
  return stores
    .filter((store) => !filters.neighborhood || store.neighborhood === filters.neighborhood)
    .filter((store) => !filters.openNow || store.status.kind === "open")
    .filter((store) => !filters.quickPickup || store.pickupMinutes <= QUICK_PICKUP_MAX_MINUTES)
    .filter((store) => !filters.activePromosOnly || Boolean(store.promo));
}

/** Driven by the header's location/radius picker (global, persisted state — not a URL param like the filters above, since it applies across every page, not just this listing). */
export function filterStoresByRadius(stores: Store[], radiusKm: number): Store[] {
  return stores.filter((store) => store.distanceMeters <= radiusKm * 1000);
}

/**
 * Driven by the header's city picker (same global, persisted state as
 * `filterStoresByRadius`). Every mock store is "Saint-Étienne" today, so
 * picking another real commune of the Métropole honestly empties the
 * list (a real empty state, not a silently-ignored pick) rather than
 * fabricating stores that don't exist there yet.
 */
export function filterStoresByCity(stores: Store[], city: string): Store[] {
  return stores.filter((store) => store.city === city);
}

/**
 * Replaces each store's `distanceMeters` with a real haversine distance
 * from `userCoordinates`, when known — the home page's single "Épiceries
 * près de vous" list is sorted on this so it reflects the consumer's own
 * position rather than the fixed mock fallback. `userCoordinates` is
 * `null` while geolocation hasn't resolved (or was denied/unsupported):
 * callers then keep the store's existing `distanceMeters`, a coherent
 * fallback rather than blocking the list.
 */
export function withComputedDistance(stores: Store[], userCoordinates: Coordinates | null): Store[] {
  if (!userCoordinates) return stores;
  return stores.map((store) => ({ ...store, distanceMeters: Math.round(getDistanceMeters(userCoordinates, store.coordinates)) }));
}

export function sortStores(stores: Store[], sort: StoreListingSort): Store[] {
  const sorted = [...stores];
  switch (sort) {
    case "distance":
      return sorted.sort((a, b) => a.distanceMeters - b.distanceMeters);
    case "rating":
      return sorted.sort((a, b) => b.rating - a.rating);
    case "pickup":
      return sorted.sort((a, b) => a.pickupMinutes - b.pickupMinutes);
    default: {
      const exhaustive: never = sort;
      throw new Error(`Unhandled store listing sort: ${JSON.stringify(exhaustive)}`);
    }
  }
}

/** "18 épiceries" / "1 épicerie" — fr-FR treats 0 as plural, same convention as `formatPromoCountLabel`. */
export function formatStoreCountLabel(count: number): string {
  return count === 1 ? "1 épicerie" : `${count} épiceries`;
}
