import type { FavoriteKindDto } from "@42markets/contracts";

import type { RecipeDifficulty } from "@/src/domain/recipe";
import type { Media } from "@/src/domain/store-merchandising";
import type { TerroirRegionSlug } from "@/src/domain/terroir";
import { computeUnitPricePerKg, formatPrice, formatUnitPrice } from "@/src/lib/format";

export type FavoriteKind = FavoriteKindDto;

export type StockStatus = "in-stock" | "low-stock" | "out-of-stock" | "unknown";

export const STOCK_STATUS_CONFIG: Record<Exclude<StockStatus, "unknown">, { label: string; tone: "success" | "warning" | "danger" }> = {
  "in-stock": { label: "En stock", tone: "success" },
  "low-stock": { label: "Stock limité", tone: "warning" },
  "out-of-stock": { label: "Indisponible", tone: "danger" },
};

/** `null` for "unknown" — no stock line is shown at all (rule: "aucune ligne si le stock est inconnu"), never a 4th config entry pretending to be a status. */
export function getStockStatusConfig(status: StockStatus) {
  return status === "unknown" ? null : STOCK_STATUS_CONFIG[status];
}

export interface FavoriteProductUnitBasis {
  quantity: number;
  unit: "g" | "ml";
}

export interface FavoriteProduct {
  id: string;
  slug: string;
  name: string;
  packagingLabel: string;
  price: number;
  storeSlug: string;
  storeName: string;
  stockStatus: StockStatus;
  /** Units the shop has (apps/api's `stockQuantity`), so the cabas never goes above it. */
  stockQuantity?: number;
  /** Derived from the product's origin; absent when it has none (never guessed). */
  terroirRegion?: TerroirRegionSlug;
  image: Media;
  /** Omitted for non-weighed items (e.g. "la botte") — `formatFavoriteUnitPrice` falls back to "Prix unitaire". */
  unitBasis?: FavoriteProductUnitBasis;
}

/**
 * "10,25 €/kg" / "4,50 €/L" / "Prix unitaire" — standard rounding (not the
 * maquette's truncation, see compte-rendu écart). Reuses
 * `computeUnitPricePerKg`/`formatUnitPrice` from `format.ts` for the "g"
 * case (same per-kg formula every other per-weight price in the app uses)
 * rather than restating the division — "ml" has no per-liter formatter
 * there yet, so that suffix is still built locally.
 */
export function formatFavoriteUnitPrice(price: number, unitBasis?: FavoriteProductUnitBasis): string {
  if (!unitBasis) return "Prix unitaire";
  if (unitBasis.unit === "g") return formatUnitPrice(computeUnitPricePerKg(price, unitBasis.quantity));
  const perLiterPrice = computeUnitPricePerKg(price, unitBasis.quantity);
  return `${formatPrice(perLiterPrice)}/L`;
}

export interface FavoriteRecipe {
  id: string;
  name: string;
  servings: number;
  image: Media;
  href: string;
  ingredientCount: number;
  /** Ingredients linked to a real product that's in stock right now. */
  inStockCount: number;
  durationMinutes: number;
  difficulty: RecipeDifficulty;
  terroirRegion: TerroirRegionSlug;
}

const FAVORITE_RECIPES_PAGE_SIZE = 24;

/** `null` = "Tous les terroirs". */
export function filterFavoriteRecipesByTerroir(recipes: FavoriteRecipe[], terroirRegion: TerroirRegionSlug | "all"): FavoriteRecipe[] {
  if (terroirRegion === "all") return recipes;
  return recipes.filter((recipe) => recipe.terroirRegion === terroirRegion);
}

/** First `page` pages (1-indexed) worth of recipes — backs "Charger plus" once the list exceeds one page, rather than a true cursor/offset API that doesn't exist for this mock data. */
export function paginateFavoriteRecipes(recipes: FavoriteRecipe[], page: number): { items: FavoriteRecipe[]; hasMore: boolean } {
  const end = page * FAVORITE_RECIPES_PAGE_SIZE;
  return { items: recipes.slice(0, end), hasMore: recipes.length > end };
}

export type FavoritesSortOption = "recent" | "price-asc" | "price-desc" | "name-asc";

export const FAVORITES_SORT_CONFIG: Record<FavoritesSortOption, { label: string }> = {
  recent: { label: "Derniers ajouts" },
  "price-asc": { label: "Prix croissant" },
  "price-desc": { label: "Prix décroissant" },
  "name-asc": { label: "Nom A→Z" },
};

/** `recentOrder` is the ids in "last added" order (index 0 = most recent) — `recent` can't be derived from `FavoriteProduct` fields alone. */
export function sortFavoriteProducts(products: FavoriteProduct[], sort: FavoritesSortOption, recentOrder: string[]): FavoriteProduct[] {
  const sorted = [...products];
  switch (sort) {
    case "recent":
      return sorted.sort((a, b) => recentOrder.indexOf(a.id) - recentOrder.indexOf(b.id));
    case "price-asc":
      return sorted.sort((a, b) => a.price - b.price);
    case "price-desc":
      return sorted.sort((a, b) => b.price - a.price);
    case "name-asc":
      return sorted.sort((a, b) => a.name.localeCompare(b.name, "fr"));
    default: {
      const exhaustive: never = sort;
      throw new Error(`Unhandled sort option: ${exhaustive}`);
    }
  }
}

export function parseFavoritesSort(value: string | undefined): FavoritesSortOption {
  if (value === "price-asc" || value === "price-desc" || value === "name-asc") return value;
  return "recent";
}

export type FavoritesTab = "produits" | "epiceries" | "recettes";

export function parseFavoritesTab(value: string | undefined): FavoritesTab {
  if (value === "epiceries" || value === "recettes") return value;
  return "produits";
}

export function parseTerroirRegionFilter(value: string | undefined): TerroirRegionSlug | "all" {
  if (value === "afrique-ouest" || value === "caraibes-ocean-indien" || value === "maghreb" || value === "asie") return value;
  return "all";
}

export interface BulkSelectionStoreSummary {
  storeSlug: string;
  storeName: string;
  count: number;
  totalPrice: number;
}

export interface BulkSelectionSummary {
  count: number;
  totalPrice: number;
  byStore: BulkSelectionStoreSummary[];
}

/**
 * Always computed from the actual selection, never a fixture number (rule:
 * "le total affiché est TOUJOURS calculé" — fixes the maquette's own
 * 32,70 €/35,50 € discrepancy, see compte-rendu écart). Out-of-stock items
 * can't be selected in the first place (callers filter them out of
 * `selectedIds` before calling this), so there's no separate skip logic here.
 */
export function computeBulkSelection(products: FavoriteProduct[], selectedIds: Set<string>): BulkSelectionSummary {
  const selected = products.filter((product) => selectedIds.has(product.id));
  const byStoreMap = new Map<string, BulkSelectionStoreSummary>();

  for (const product of selected) {
    const existing = byStoreMap.get(product.storeSlug);
    if (existing) {
      existing.count += 1;
      existing.totalPrice += product.price;
    } else {
      byStoreMap.set(product.storeSlug, { storeSlug: product.storeSlug, storeName: product.storeName, count: 1, totalPrice: product.price });
    }
  }

  return {
    count: selected.length,
    totalPrice: selected.reduce((sum, product) => sum + product.price, 0),
    byStore: Array.from(byStoreMap.values()),
  };
}

export interface FavoriteProductStoreGroup {
  storeSlug: string;
  storeName: string;
  products: FavoriteProduct[];
}

/**
 * Groups the already-filtered/sorted product list by store, preserving the
 * incoming order within each group (so the active sort still applies inside
 * every store section) — backs the "un panier = une épicerie" grouping on
 * the Favoris Produits tab, the same rule `BulkAddBar` already enforces at
 * checkout time.
 */
export function groupFavoriteProductsByStore(products: FavoriteProduct[]): FavoriteProductStoreGroup[] {
  const groups = new Map<string, FavoriteProductStoreGroup>();
  for (const product of products) {
    const existing = groups.get(product.storeSlug);
    if (existing) {
      existing.products.push(product);
    } else {
      groups.set(product.storeSlug, { storeSlug: product.storeSlug, storeName: product.storeName, products: [product] });
    }
  }
  return Array.from(groups.values());
}

export interface FavoriteProductFilters {
  terroirRegion: TerroirRegionSlug | "all";
  inStockOnly: boolean;
  storeSlugs: string[];
  query: string;
  /** The left rail's "Origine des boutiques": keep the products of a shop carrying any of these origins (empty/absent = no filter). */
  origins?: string[];
  /** The origins of a shop, by slug (the shops' own product origins); a shop without any is out as soon as an origin is checked. */
  originsOfStore?: (storeSlug: string) => string[] | undefined;
}

/** Pure, tested — every Favoris toolbar control (terroir chip, "En stock uniquement", boutiques, search) narrows the same list, never client-only state hidden from the URL. */
export function filterFavoriteProducts(products: FavoriteProduct[], filters: FavoriteProductFilters): FavoriteProduct[] {
  const normalizedQuery = filters.query.trim().toLowerCase();
  return products.filter((product) => {
    if (filters.terroirRegion !== "all" && product.terroirRegion !== filters.terroirRegion) return false;
    if (filters.inStockOnly && product.stockStatus !== "in-stock") return false;
    if (filters.storeSlugs.length > 0 && !filters.storeSlugs.includes(product.storeSlug)) return false;
    if (filters.origins?.length && !filters.origins.some((origin) => filters.originsOfStore?.(product.storeSlug)?.includes(origin))) return false;
    if (normalizedQuery && !product.name.toLowerCase().includes(normalizedQuery)) return false;
    return true;
  });
}

/**
 * The rail's "Épiceries" checkboxes: with no `boutiques=` filter every shop is
 * checked; unchecking one keeps the others, checking it back (all checked
 * again) clears the filter. Unchecking the last shop shown does nothing — a
 * filter that hides everything is never offered.
 */
export function toggleFavoriteStore(allSlugs: string[], selectedSlugs: string[], slug: string): string[] {
  const checked = selectedSlugs.length > 0 ? selectedSlugs : allSlugs;
  const next = checked.includes(slug) ? checked.filter((value) => value !== slug) : [...checked, slug];
  if (next.length === 0) return selectedSlugs;
  return next.length >= allSlugs.length && allSlugs.every((value) => next.includes(value)) ? [] : next;
}

export interface FavoritesCounts {
  products: number;
  stores: number;
  recipes: number;
}

/** "Mes produits favoris" / "Mes épiceries favorites" / "Mes recettes favorites" — the per-tab intro copy. */
export function getFavoritesTabIntro(tab: FavoritesTab): string {
  switch (tab) {
    case "produits":
      return "Retrouvez vos produits sauvegardés et réassortissez-les en un clic pour votre prochaine commande Click & Collect dans vos épiceries de quartier.";
    case "epiceries":
      return "Retrouvez vos articles sauvegardés et terroirs d'ailleurs pour préparer votre commande Click & Collect auprès de vos épiceries indépendantes de quartier.";
    case "recettes":
      return "Retrouvez vos recettes du terroir sauvegardées et cuisinez les saveurs authentiques du monde avec les ingrédients frais disponibles en Click & Collect dans vos épiceries de quartier.";
    default: {
      const exhaustive: never = tab;
      throw new Error(`Unhandled favorites tab: ${JSON.stringify(exhaustive)}`);
    }
  }
}

/**
 * The header's right-side insert — always derived from the SAME `counts`
 * object that feeds the tab badges, so the two numbers can never diverge
 * (rule: the maquette itself shows "Épiceries 3" next to "5 épiceries" /
 * "24 recettes" next to a badge of 3 — both are bugs this function can't
 * reproduce, by construction).
 */
export function formatFavoritesHeaderInsight(tab: FavoritesTab, counts: FavoritesCounts, cityName: string): string {
  switch (tab) {
    case "produits":
      return counts.products <= 1 ? `${counts.products} produit sauvegardé` : `${counts.products} produits sauvegardés`;
    case "epiceries":
    {
      // "à <ville>" only when a town is known (the profile's own) — never a default town.
      const where = cityName ? ` à ${cityName}` : "";
      return counts.stores <= 1 ? `${counts.stores} épicerie sauvegardée${where}` : `${counts.stores} épiceries sauvegardées${where}`;
    }
    case "recettes":
      return counts.recipes <= 1 ? `${counts.recipes} recette sauvegardée` : `${counts.recipes} recettes sauvegardées`;
    default: {
      const exhaustive: never = tab;
      throw new Error(`Unhandled favorites tab: ${JSON.stringify(exhaustive)}`);
    }
  }
}
