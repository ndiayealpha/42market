import type { SearchResultProduct } from "@/src/domain/product-cards";

/** Union, not a free-text string — a store's one headline fact, rendered by an exhaustive switch (rule O). */
export type StoreHighlight = { kind: "promo"; text: string } | { kind: "neutral"; text: string } | { kind: "tagline"; text: string };

export type StoreResultsLink =
  | { kind: "catalog"; totalCount: number; href: string }
  | { kind: "search"; foundCount: number; href: string }
  | { kind: "aisle"; aisleLabel: string; href: string };

/** Fallback when the data gives no explicit link kind: more matches than shown → "search", otherwise "catalog" (rule: never a dangling "voir tout" with nothing more to show). */
export function resolveStoreResultsLink(displayedCount: number, foundCount: number, catalogHref: string, searchHref: string): StoreResultsLink {
  return foundCount > displayedCount ? { kind: "search", foundCount, href: searchHref } : { kind: "catalog", totalCount: foundCount, href: catalogHref };
}

export interface SearchStoreGroup {
  slug: string;
  name: string;
  rating?: { average: number; reviewCount?: number };
  pickupLabel: string;
  distanceLabel: string;
  /** For the "distance" sort; omitted when unknown (listed last). */
  distanceMeters?: number;
  highlight: StoreHighlight;
  resultsLink: StoreResultsLink;
  products: SearchResultProduct[];
}

export const SEARCH_GROUP_MAX_PRODUCTS = 6;

/**
 * Only sorts the data can back: no review system exists yet (so no "Mieux
 * notées") and every shop has the same express pickup rule (so no "Retrait
 * le plus rapide"). Old `tri=` values in a URL fall back to "distance".
 */
export type SearchSortOption = "distance" | "price-asc";

export const SEARCH_SORT_CONFIG: Record<SearchSortOption, { label: string }> = {
  distance: { label: "Distance croissante" },
  "price-asc": { label: "Prix croissant" },
};

export function parseSearchSort(value: string | undefined): SearchSortOption {
  if (value === "price-asc") return value;
  return "distance";
}

export interface SearchFiltersState {
  promoOnly: boolean;
  storeSlug: string | "all";
  sort: SearchSortOption;
}

/** Unknown/missing values fall back to their defaults, never a crash (rule 10) — every control's state lives in the URL, never hidden client-only state. */
export function parseSearchFilters(params: { promo?: string; epicerie?: string; tri?: string }): SearchFiltersState {
  return {
    promoOnly: params.promo === "1",
    storeSlug: params.epicerie ?? "all",
    sort: parseSearchSort(params.tri),
  };
}

/** Trims, compacts internal whitespace, and caps length — the query is only ever rendered as text, never injected as markup. */
export function normalizeSearchQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, 80);
}

export interface SearchCrossLink {
  label: string;
  href: string;
}

export interface SearchResultsSummary {
  query: string;
  totalResults: number;
  totalStoresWithResults: number;
  cityLabel: string;
  groups: SearchStoreGroup[];
  /** "Voir aussi dans le Carnet / Recettes" — populated when the query also matches a recipe or article title, independent of whether any product matched. */
  crossLinks: SearchCrossLink[];
}

/** Pure sort over already-filtered groups — unknown option never reached thanks to `parseSearchSort`. */
export function sortSearchGroups(groups: SearchStoreGroup[], sort: SearchSortOption): SearchStoreGroup[] {
  const sorted = [...groups];
  switch (sort) {
    case "distance":
      return sorted.sort((a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity));
    case "price-asc":
      return sorted.sort((a, b) => Math.min(...a.products.map((p) => p.price), Infinity) - Math.min(...b.products.map((p) => p.price), Infinity));
    default: {
      const exhaustive: never = sort;
      throw new Error(`Unhandled sort option: ${exhaustive}`);
    }
  }
}

/** A store filtered out entirely by "Promo en cours" has no matching products left — omitted, never an empty card (rule 10). */
export function filterSearchGroups(groups: SearchStoreGroup[], filters: SearchFiltersState): SearchStoreGroup[] {
  return groups
    .filter((group) => filters.storeSlug === "all" || group.slug === filters.storeSlug)
    .filter((group) => (filters.promoOnly ? group.products.some((product) => product.badge?.kind === "discount") : true));
}
