"use client";

import { useQuery } from "@tanstack/react-query";

import { MAX_SHOPS_PER_PRODUCT_QUERY } from "@42markets/contracts";

import type { Product } from "@/src/domain/catalog";
import { productsApi, toCatalogProduct } from "@/src/services/shops.api";

/** The home's product rails: running promotions, best sellers, recent arrivals. */
export type HomeProductsKind = "promo" | "best" | "new";

/** Enough for a row on a wide screen plus a scroll's worth. */
export const HOME_RAIL_LIMIT = 16;

/**
 * Real products of one kind, from the shops around the visitor only
 * (`storeSlugs`, the same list as "Épiceries près de vous"). No shop around =
 * no request and no products: the rail then hides itself. `storeSlugs` comes
 * nearest first: beyond the API's cap (`MAX_SHOPS_PER_PRODUCT_QUERY`, a 400
 * above it) only the nearest shops are asked for.
 */
export function useHomeProducts(kind: HomeProductsKind, storeSlugs: string[]) {
  // Sorted for a stable cache key once the nearest ones are picked.
  const shops = storeSlugs.slice(0, MAX_SHOPS_PER_PRODUCT_QUERY).sort().join(",");
  const query = useQuery({
    queryKey: ["home-products", kind, shops],
    queryFn: async (): Promise<Product[]> => (await productsApi.search({ filter: kind, shops, limit: HOME_RAIL_LIMIT })).map(toCatalogProduct),
    enabled: shops.length > 0,
  });
  return { products: query.data ?? [], isLoading: shops.length > 0 && query.isPending };
}
