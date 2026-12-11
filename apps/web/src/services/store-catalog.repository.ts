import type { Category } from "@/src/domain/store-merchandising";
import type { CatalogScope, CatalogSortOption, Product } from "@/src/domain/catalog";
import { productsApi, shopsApi, toCatalogProduct } from "@/src/services/shops.api";

export interface ProductsPage {
  products: Product[];
  page: number;
  pageSize: number;
  totalCount: number;
}

/**
 * A single store's own aisles/products — distinct from
 * `catalog.repository.ts` (the store listing + preorders).
 */
export interface StoreCatalogRepository {
  getAisles(storeSlug: string): Promise<Category[]>;
  getProducts(storeSlug: string, scope: CatalogScope, sort: CatalogSortOption, page: number): Promise<ProductsPage>;
}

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
};
