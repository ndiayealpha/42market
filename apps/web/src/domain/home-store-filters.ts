import { type Store, type StoreServiceFilter, storeOffersService } from "./store";

/** The rail's quick shortcuts that filter the grid (the others are links). */
export type HomeQuickFilter = "all" | "open" | "promos";

export type HomeServiceFilter = StoreServiceFilter;

export interface HomeStoreFilters {
  quick: HomeQuickFilter;
  /** Any of these origins (empty = no origin filter). */
  origins: string[];
  /** Every one of these services (empty = no service filter). */
  services: HomeServiceFilter[];
}

export const DEFAULT_HOME_STORE_FILTERS: HomeStoreFilters = { quick: "all", origins: [], services: [] };

/** Grid page size, and the "Voir plus" step (Figma: "Affichage de 9 sur 18"): three full rows of 3. */
export const HOME_STORES_PAGE_SIZE = 9;

export function matchesQuickFilter(store: Store, quick: HomeQuickFilter): boolean {
  if (quick === "open") return store.status.kind === "open";
  if (quick === "promos") return Boolean(store.promo);
  return true;
}

export function filterHomeStores(stores: Store[], filters: HomeStoreFilters): Store[] {
  return stores.filter(
    (store) =>
      matchesQuickFilter(store, filters.quick) &&
      (filters.origins.length === 0 || filters.origins.some((origin) => store.origins?.includes(origin))) &&
      filters.services.every((service) => storeOffersService(store, service))
  );
}

/** Toggles a value in a list (checkbox groups). */
export function toggleValue<T>(values: T[], value: T): T[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

/** "15–20 min": from express preparation to the standard lead time (platform rules). */
export function readyLabel(expressReadyMinutes: number, pickupLeadMinutes: number): string {
  const low = Math.min(expressReadyMinutes, pickupLeadMinutes);
  const high = Math.max(expressReadyMinutes, pickupLeadMinutes);
  return low === high ? `${low} min` : `${low}–${high} min`;
}

/** "Click & Collect 15–20 min" from the platform rules (express preparation → standard lead time). */
export function clickCollectLabel(expressReadyMinutes: number, pickupLeadMinutes: number): string {
  return `Click & Collect ${readyLabel(expressReadyMinutes, pickupLeadMinutes)}`;
}


/** The shops' slugs, from their page link ("/main/epiceries/{slug}"): what the product listings filter on. */
export function storeSlugsOf(stores: Store[]): string[] {
  return stores.flatMap((store) => {
    const slug = store.href.split("/").filter(Boolean).pop();
    return slug ? [decodeURIComponent(slug)] : [];
  });
}
