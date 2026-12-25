"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  computeBulkSelection,
  filterFavoriteProducts,
  filterFavoriteRecipesByTerroir,
  sortFavoriteProducts,
  type FavoritesSortOption,
  type FavoritesTab,
} from "@/src/domain/favorites";
import { parseStoreListingOrigins } from "@/src/domain/store-listing";
import { countStoreOrigins, filterStoresByOrigins, limitOriginOptions } from "@/src/domain/store-origins";
import type { TerroirRegionSlug } from "@/src/domain/terroir";
import { useAllStores } from "@/src/hooks/useAllStores";
import { useFavoriteCounts } from "@/src/hooks/useFavoriteCounts";
import { useFavoriteProducts } from "@/src/hooks/useFavoriteProducts";
import { useFavoriteRecipes } from "@/src/hooks/useFavoriteRecipes";
import { useFavoriteStores } from "@/src/hooks/useFavoriteStores";
import { routes } from "@/src/lib/routing/routes";

import { FavoritesTemplate } from "./FavoritesTemplate";

/** How many origins the left rail lists (the Figma lists 5; the checked ones always stay). */
const RAIL_ORIGINS_LIMIT = 8;

export interface FavoritesViewProps {
  cityName: string;
  activeTab: FavoritesTab;
  sort: FavoritesSortOption;
  terroirRegion: TerroirRegionSlug | "all";
  inStockOnly: boolean;
  storeSlugs: string[];
  /** `?origine=` as written in the URL; only the origins the tab's shops really have apply. */
  origins: string[];
  query: string;
  now: Date;
  lastSyncedAtIso: string;
}

interface UrlState {
  onglet?: FavoritesTab;
  tri?: FavoritesSortOption;
  terroir?: TerroirRegionSlug | "all";
  stock?: boolean;
  boutiques?: string[];
  origine?: string[];
  q?: string;
}

/** Thin container: wires every hook, resolves the view model (filter/sort/bulk-selection), and hands it to the pure `FavoritesTemplate`. */
export function FavoritesView({ cityName, activeTab, sort, terroirRegion, inStockOnly, storeSlugs, origins, query, now, lastSyncedAtIso }: FavoritesViewProps) {
  const router = useRouter();
  const [isSelectionMode, setSelectionMode] = useState(false);
  const [manualSelectedIds, setManualSelectedIds] = useState<Set<string> | null>(null);
  const [recipePage, setRecipePage] = useState(1);

  const { counts } = useFavoriteCounts();
  const productsQuery = useFavoriteProducts(activeTab === "produits");
  const storesQuery = useFavoriteStores(activeTab === "epiceries");
  const recipesQuery = useFavoriteRecipes(activeTab === "recettes");
  const allStores = useAllStores();

  function buildHref(overrides: UrlState): string {
    const next: Required<UrlState> = {
      onglet: overrides.onglet ?? activeTab,
      tri: overrides.tri ?? sort,
      terroir: overrides.terroir ?? terroirRegion,
      stock: overrides.stock ?? inStockOnly,
      boutiques: overrides.boutiques ?? storeSlugs,
      origine: overrides.origine ?? origins,
      q: overrides.q ?? query,
    };
    const params = new URLSearchParams();
    if (next.onglet !== "produits") params.set("onglet", next.onglet);
    if (next.tri !== "recent") params.set("tri", next.tri);
    if (next.terroir !== "all") params.set("terroir", next.terroir);
    if (next.stock) params.set("stock", "1");
    if (next.boutiques.length > 0) params.set("boutiques", next.boutiques.join(","));
    if (next.origine.length > 0) params.set("origine", next.origine.join(","));
    if (next.q) params.set("q", next.q);
    const search = params.toString();
    return search ? `${routes.main.favorites}?${search}` : routes.main.favorites;
  }

  function navigate(overrides: UrlState) {
    router.push(buildHref(overrides));
  }

  // The left rail's "Origine des boutiques": the shops' own product origins, for the shops of this tab's favorites.
  const originsBySlug = new Map(allStores.stores.map((store) => [store.id, store.origins]));
  const originsOfStore = (slug: string) => originsBySlug.get(slug);
  const railShopSlugs =
    activeTab === "epiceries" ? storesQuery.stores.map((store) => store.slug) : Array.from(new Set(productsQuery.products.map((product) => product.storeSlug)));
  const originOptions = countStoreOrigins(railShopSlugs.map((slug) => ({ origins: originsOfStore(slug) })));
  const selectedOrigins = parseStoreListingOrigins(origins.join(","), originOptions.map((option) => option.origin));

  const filteredProducts = sortFavoriteProducts(
    filterFavoriteProducts(productsQuery.products, { terroirRegion, inStockOnly, storeSlugs, query, origins: selectedOrigins, originsOfStore }),
    sort,
    productsQuery.recentOrder
  );

  const defaultSelectedIds = new Set(filteredProducts.filter((product) => product.stockStatus !== "out-of-stock").map((product) => product.id));
  const selectedIds = manualSelectedIds ?? defaultSelectedIds;
  const bulkSelection = computeBulkSelection(filteredProducts, selectedIds);

  const storeOptions = Array.from(
    productsQuery.products.reduce((shops, product) => {
      const shop = shops.get(product.storeSlug);
      shops.set(product.storeSlug, { slug: product.storeSlug, name: product.storeName, count: (shop?.count ?? 0) + 1 });
      return shops;
    }, new Map<string, { slug: string; name: string; count: number }>()).values()
  );

  const filteredRecipes = filterFavoriteRecipesByTerroir(recipesQuery.recipes, terroirRegion);

  return (
    <FavoritesTemplate
      cityName={cityName}
      activeTab={activeTab}
      getTabHref={(tab) => buildHref({ onglet: tab })}
      counts={counts}
      lastSyncedAtIso={lastSyncedAtIso}
      now={now}
      sort={sort}
      onSortChange={(value) => navigate({ tri: value })}
      terroirRegion={terroirRegion}
      getTerroirHref={(region) => buildHref({ terroir: region })}
      inStockOnly={inStockOnly}
      onInStockOnlyChange={(value) => navigate({ stock: value })}
      storeOptions={storeOptions}
      selectedStoreSlugs={storeSlugs}
      onStoreSlugsChange={(slugs) => navigate({ boutiques: slugs })}
      originOptions={limitOriginOptions(originOptions, RAIL_ORIGINS_LIMIT, selectedOrigins)}
      selectedOrigins={selectedOrigins}
      onOriginsChange={(next) => navigate({ origine: next })}
      onResetFilters={() => navigate({ tri: "recent", terroir: "all", stock: false, boutiques: [], origine: [], q: "" })}
      resetFiltersHref={buildHref({ tri: "recent", terroir: "all", stock: false, boutiques: [], origine: [], q: "" })}
      products={filteredProducts}
      isProductsLoading={productsQuery.isLoading}
      isProductsError={productsQuery.isError}
      onRetryProducts={productsQuery.refetch}
      isSelectionMode={isSelectionMode}
      onToggleSelectionMode={() => {
        setSelectionMode((value) => !value);
        setManualSelectedIds(null);
      }}
      selectedIds={selectedIds}
      onToggleSelect={(productId) => {
        const next = new Set(manualSelectedIds ?? defaultSelectedIds);
        if (next.has(productId)) next.delete(productId);
        else next.add(productId);
        setManualSelectedIds(next);
      }}
      bulkSelection={bulkSelection}
      favoriteStores={filterStoresByOrigins(storesQuery.stores, selectedOrigins, originsOfStore)}
      isStoresLoading={storesQuery.isLoading}
      isStoresError={storesQuery.isError}
      onRetryStores={storesQuery.refetch}
      favoriteRecipes={filteredRecipes}
      recipeCount={recipesQuery.recipes.length}
      isRecipesLoading={recipesQuery.isLoading}
      isRecipesError={recipesQuery.isError}
      onRetryRecipes={recipesQuery.refetch}
      recipeTerroirRegion={terroirRegion}
      getRecipeTerroirHref={(region) => buildHref({ terroir: region })}
      recipePage={recipePage}
      onLoadMoreRecipes={() => setRecipePage((page) => page + 1)}
    />
  );
}
