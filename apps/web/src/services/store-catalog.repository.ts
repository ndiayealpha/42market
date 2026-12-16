import type { Category } from "@/src/domain/store-merchandising";
import type { CatalogScope, CatalogSortOption, Product } from "@/src/domain/catalog";
import type { ProductsQuery } from "@42markets/contracts";

import { STORE_CATALOG_VIEW_FILTER, STORE_PRICE_RANGES, type StoreCatalogFilters, type StoreCatalogView } from "@/src/domain/store-catalog-filters";
import { productsApi, shopsApi, toCatalogProduct } from "@/src/services/shops.api";

export interface ProductsPage {
  products: Product[];
  page: number;
  pageSize: number;
  totalCount: number;
}

/** The desktop store page's grid: aisle (+ sub-aisle), left-rail view and right-rail filters. */
export interface StoreProductsRequest {
  scope: CatalogScope;
  subcategory?: string;
  view: StoreCatalogView;
  filters: StoreCatalogFilters;
}

export interface StoreProductsPage extends ProductsPage {
  /** The aisle's distinct origins, whatever the filters — the "Origine" choices. */
  origins: string[];
}

/**
 * A single store's own aisles/products — distinct from
 * `catalog.repository.ts` (the store listing + preorders).
 */
export interface StoreCatalogRepository {
  getAisles(storeSlug: string): Promise<Category[]>;
  getProducts(storeSlug: string, scope: CatalogScope, sort: CatalogSortOption, page: number): Promise<ProductsPage>;
  getStoreProducts(storeSlug: string, request: StoreProductsRequest, page: number): Promise<StoreProductsPage>;
  /** How many products a left-rail shortcut holds ("Bons plans 100", "Nouveautés 12"). */
  countProducts(storeSlug: string, filter: NonNullable<ProductsQuery["filter"]>): Promise<number>;
}

export const STORE_PRODUCTS_PAGE_SIZE = 20;

export const PRODUCTS_PAGE_SIZE = 24;

/**
 * Aisles and products come from the database (`GET /shops/:slug/categories`,
 * `GET /shops/:slug/products`) with real counts and real paging — the
 * former fixture announced 240 products by repeating the same 24.
 *
 * The recipe kit is editorial content (recipes aren't a database model):
 * still a fixture, shown for "loirivoire" only.
 */
export const storeCatalogRepository: StoreCatalogRepository = {
  async getAisles(storeSlug) {
    return shopsApi.getCategories(storeSlug);
  },

  async getProducts(storeSlug, scope, sort, page) {
    const result = await productsApi.listShopProducts(storeSlug, {
      rayon: scope.type === "rayon" ? scope.slug : undefined,
      sort,
      page,
      pageSize: PRODUCTS_PAGE_SIZE,
    });
    return { products: result.products.map(toCatalogProduct), page: result.page, pageSize: result.pageSize, totalCount: result.totalCount };
  },

  async getStoreProducts(storeSlug, { scope, subcategory, view, filters }, page) {
    const range = STORE_PRICE_RANGES.find((candidate) => candidate.id === filters.price);
    const q = filters.q.trim();
    const result = await productsApi.listShopProducts(storeSlug, {
      rayon: scope.type === "rayon" ? scope.slug : undefined,
      sous: scope.type === "rayon" ? subcategory : undefined,
      filter: STORE_CATALOG_VIEW_FILTER[view],
      promoKind: view === "bons-plans" && filters.promoKind !== "all" ? filters.promoKind : undefined,
      q: q || undefined,
      inStock: filters.inStock || undefined,
      minPrice: range?.min,
      maxPrice: range?.max,
      origins: filters.origins.length > 0 ? filters.origins : undefined,
      page,
      pageSize: STORE_PRODUCTS_PAGE_SIZE,
    });
    return {
      products: result.products.map(toCatalogProduct),
      page: result.page,
      pageSize: result.pageSize,
      totalCount: result.totalCount,
      origins: result.origins ?? [],
    };
  },

  async countProducts(storeSlug, filter) {
    const result = await productsApi.listShopProducts(storeSlug, { filter, pageSize: 1 });
    return result.totalCount;
  },
};
