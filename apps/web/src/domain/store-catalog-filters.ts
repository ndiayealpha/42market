import type { ProductsQuery } from "@42markets/contracts";

/**
 * The store page's desktop catalog (Figma "Home page épicerie"): which list
 * the left rail picked (`vue`), and the right rail's filters.
 */

/** Left-rail shortcuts beyond "Tout le rayon" — `?vue=` on the `/rayons` route; "bons-plans" is the store's own `/bons-plans` route. */
export type StoreCatalogView = "tout" | "nouveautes" | "meilleures-ventes" | "bons-plans";

export function parseStoreCatalogView(value: string | string[] | undefined): StoreCatalogView {
  return value === "nouveautes" || value === "meilleures-ventes" ? value : "tout";
}

export const STORE_CATALOG_VIEW_FILTER: Record<StoreCatalogView, ProductsQuery["filter"]> = {
  tout: undefined,
  nouveautes: "new",
  "meilleures-ventes": "best",
  "bons-plans": "promo",
};

export type StorePriceRange = "all" | "lt3" | "3to6" | "gte6";

export const STORE_PRICE_RANGES: ReadonlyArray<{ id: StorePriceRange; label: string; min?: number; max?: number }> = [
  { id: "all", label: "Tout" },
  { id: "lt3", label: "Moins de 3 €", max: 3 },
  { id: "3to6", label: "3 € – 6 €", min: 3, max: 6 },
  { id: "gte6", label: "6 € et plus", min: 6 },
];

/** The bons-plans page's "Type de promo" — only the kinds the data can tell apart (multi-buy offers and discovery baskets aren't modelled). */
export type StorePromoKind = "all" | "flash" | "anti-gaspi";

export const STORE_PROMO_KINDS: ReadonlyArray<{ id: StorePromoKind; label: string }> = [
  { id: "all", label: "Toutes les promos" },
  { id: "flash", label: "Ventes flash" },
  { id: "anti-gaspi", label: "Dates courtes anti-gaspi" },
];

/** The bons-plans page's `?type=` (which also knows "multibuy"/"discovery") → a kind the grid can filter on. */
export function toStorePromoKind(type: string | undefined): StorePromoKind {
  return type === "flash" || type === "anti-gaspi" ? type : "all";
}

export interface StoreCatalogFilters {
  q: string;
  inStock: boolean;
  price: StorePriceRange;
  origins: string[];
  /** Only read on the bons-plans view. */
  promoKind: StorePromoKind;
}

/** Figma ticks "En stock uniquement" by default: the grid shows what can be bought now. */
export const DEFAULT_STORE_CATALOG_FILTERS: StoreCatalogFilters = { q: "", inStock: true, price: "all", origins: [], promoKind: "all" };

/** How many filters differ from the defaults (the search box aside) — the phone "Filtres" button's badge. */
export function countStoreCatalogFilters(filters: StoreCatalogFilters): number {
  return (
    (filters.inStock !== DEFAULT_STORE_CATALOG_FILTERS.inStock ? 1 : 0) +
    (filters.price !== DEFAULT_STORE_CATALOG_FILTERS.price ? 1 : 0) +
    filters.origins.length +
    (filters.promoKind !== DEFAULT_STORE_CATALOG_FILTERS.promoKind ? 1 : 0)
  );
}

export function hasActiveStoreCatalogFilters(filters: StoreCatalogFilters): boolean {
  return filters.q.trim() !== "" || filters.inStock !== DEFAULT_STORE_CATALOG_FILTERS.inStock || filters.price !== "all" || filters.origins.length > 0 || filters.promoKind !== "all";
}

/** The page heading of a store's catalogue: the aisle's own label on a rayon page, the store's name otherwise (shared by the desktop and phone layouts so the page carries a single `h1`). */
export function getStoreCatalogTitle({ storeName, view, aisleLabel, isAisle }: { storeName: string; view: StoreCatalogView; aisleLabel?: string; isAisle: boolean }): string {
  if (view === "bons-plans") return aisleLabel ? `Bons plans · ${aisleLabel}` : `Bons plans de ${storeName}`;
  if (isAisle) {
    const label = aisleLabel ?? "Rayon";
    // The rail's "Rayons en arrivage" narrows the new arrivals to one aisle.
    if (view === "nouveautes") return `Nouveautés · ${label}`;
    if (view === "meilleures-ventes") return `Meilleures ventes · ${label}`;
    return label;
  }
  if (view === "nouveautes") return `Nouveautés de ${storeName}`;
  if (view === "meilleures-ventes") return `Meilleures ventes de ${storeName}`;
  return `Les rayons de ${storeName}`;
}
