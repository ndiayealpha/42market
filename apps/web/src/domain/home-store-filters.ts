import type { MerchantServiceDto } from "@42markets/contracts";

import type { Store } from "./store";

/** The rail's quick shortcuts that filter the grid (the others are links). */
export type HomeQuickFilter = "all" | "open" | "promos";

/** "click-collect" = the shop takes orders right now; the others are declared in-store services. */
export type HomeServiceFilter = "click-collect" | MerchantServiceDto;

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

/** How many origins the rail offers (Figma lists 5). */
export const HOME_ORIGINS_LIMIT = 5;

function hasService(store: Store, service: HomeServiceFilter): boolean {
  if (service === "click-collect") return store.acceptsOrders !== false;
  return store.services?.includes(service) ?? false;
}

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
      filters.services.every((service) => hasService(store, service))
  );
}

/** The origins most shops around carry (by number of shops, then alphabetically) — only real product origins. */
export function topStoreOrigins(stores: Store[], limit = HOME_ORIGINS_LIMIT): string[] {
  const counts = new Map<string, number>();
  for (const store of stores) for (const origin of new Set(store.origins ?? [])) counts.set(origin, (counts.get(origin) ?? 0) + 1);
  return [...counts.entries()]
    .sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b, "fr"))
    .slice(0, limit)
    .map(([origin]) => origin);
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

/** The services always offered as filters; the others only once a shop around declares them. */
const ALWAYS_OFFERED_SERVICES: MerchantServiceDto[] = ["point-relais-colis", "transfert-argent", "envoi-colis"];
const OTHER_SERVICES: MerchantServiceDto[] = ["boucherie-halal", "cosmetiques"];

/** The service checkboxes offered (besides Click & Collect): the usual ones, then those a shop around declares. */
export function homeServiceOptions(declaredServices: MerchantServiceDto[]): MerchantServiceDto[] {
  return [...ALWAYS_OFFERED_SERVICES, ...OTHER_SERVICES.filter((service) => declaredServices.includes(service))];
}

/** The shops' slugs, from their page link ("/main/epiceries/{slug}"): what the product listings filter on. */
export function storeSlugsOf(stores: Store[]): string[] {
  return stores.flatMap((store) => {
    const slug = store.href.split("/").filter(Boolean).pop();
    return slug ? [decodeURIComponent(slug)] : [];
  });
}
