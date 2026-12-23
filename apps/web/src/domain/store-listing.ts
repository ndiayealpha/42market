import type { Coordinates } from "@/src/domain/geolocation";
import { getDistanceMeters } from "@/src/domain/geolocation";
import type { Store } from "@/src/domain/store";
import { merchantServiceSchema, type MerchantServiceDto } from "@42markets/contracts";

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
  /** Shops carrying products from any of these origins (empty = no origin filter). */
  origins: string[];
  /** Shops declaring every one of these in-store services (empty = no service filter). */
  services: MerchantServiceDto[];
}

export const DEFAULT_STORE_LISTING_FILTERS: StoreListingFilters = {
  neighborhood: null,
  openNow: false,
  quickPickup: false,
  activePromosOnly: false,
  origins: [],
  services: [],
};

/** `?origine=Sénégal,Mali` → the values that are real origins of the shops (unknown ones dropped). */
export function parseStoreListingOrigins(value: string | string[] | undefined, availableOrigins: string[]): string[] {
  if (typeof value !== "string") return [];
  return Array.from(new Set(value.split(",").filter((origin) => availableOrigins.includes(origin))));
}

/** `?service=envoi-colis,transfert-argent` → the known in-store services (unknown ones dropped). */
export function parseStoreListingServices(value: string | string[] | undefined): MerchantServiceDto[] {
  if (typeof value !== "string") return [];
  const known = merchantServiceSchema.options as readonly string[];
  return Array.from(new Set(value.split(",").filter((service): service is MerchantServiceDto => known.includes(service))));
}

/** Every distinct product origin across the shops, by number of shops carrying it then alphabetically. */
export function getStoreOrigins(stores: Store[]): string[] {
  const counts = new Map<string, number>();
  for (const store of stores) for (const origin of new Set(store.origins ?? [])) counts.set(origin, (counts.get(origin) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr")).map(([origin]) => origin);
}

/** Every in-store service declared by at least one shop, in the schema's order. */
export function getDeclaredStoreServices(stores: Store[]): MerchantServiceDto[] {
  const declared = new Set(stores.flatMap((store) => store.services ?? []));
  return merchantServiceSchema.options.filter((service) => declared.has(service));
}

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
    .filter((store) => !filters.activePromosOnly || Boolean(store.promo))
    .filter((store) => filters.origins.length === 0 || filters.origins.some((origin) => store.origins?.includes(origin)))
    .filter((store) => filters.services.every((service) => store.services?.includes(service)));
}

/** Driven by the header's location/radius picker (global, persisted state — not a URL param like the filters above, since it applies across every page). Expects distances from the visitor's place (`withComputedDistance`). */
export function filterStoresByRadius(stores: Store[], radiusKm: number): Store[] {
  return stores.filter((store) => store.distanceMeters <= radiusKm * 1000);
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

/** The shops within `radiusKm` of the visitor's place, each with its real distance from it. */
export function storesNear(stores: Store[], place: Coordinates, radiusKm: number): Store[] {
  return filterStoresByRadius(withComputedDistance(stores, place), radiusKm);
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
