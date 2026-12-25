"use client";

import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { ProductsQuery } from "@42markets/contracts";

import { storeCatalogRepository, type StoreProductsRequest } from "@/src/services/store-catalog.repository";

/** The desktop store page's grid — one page of 20 at a time; changing a filter keeps the previous grid on screen until the new one arrives. */
export function useStoreProducts(storeSlug: string, request: StoreProductsRequest) {
  const query = useInfiniteQuery({
    queryKey: ["catalog", "store-products", storeSlug, request],
    queryFn: ({ pageParam }) => storeCatalogRepository.getStoreProducts(storeSlug, request, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.page * lastPage.pageSize < lastPage.totalCount ? lastPage.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });

  const firstPage = query.data?.pages[0];
  return {
    products: query.data?.pages.flatMap((page) => page.products) ?? [],
    totalCount: firstPage?.totalCount ?? 0,
    origins: firstPage?.origins ?? [],
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
    hasMore: Boolean(query.hasNextPage),
    isLoadingMore: query.isFetchingNextPage,
    loadMore: query.fetchNextPage,
  };
}

/** "Bons plans 100" / "Nouveautés 12" / "Ventes flash 47" — undefined while loading, off or on error (the badge is then left out). */
export function useStoreProductCount(storeSlug: string, filter: NonNullable<ProductsQuery["filter"]>, options: { promoKind?: ProductsQuery["promoKind"]; enabled?: boolean } = {}) {
  const { promoKind, enabled = true } = options;
  const query = useQuery({
    queryKey: ["catalog", "store-product-count", storeSlug, filter, promoKind ?? null],
    queryFn: () => storeCatalogRepository.countProducts(storeSlug, filter, promoKind),
    enabled,
  });
  return query.data;
}

/** The products of a shortcut ("Rayons en promotion", "Rayons en arrivage") tallied by aisle slug — undefined while loading, off or on error. */
export function useStoreAisleCounts(storeSlug: string, filter: NonNullable<ProductsQuery["filter"]>, enabled = true) {
  const query = useQuery({
    queryKey: ["catalog", "store-aisle-counts", storeSlug, filter],
    queryFn: () => storeCatalogRepository.countProductsByAisle(storeSlug, filter),
    enabled,
    staleTime: 60_000,
  });
  return query.data;
}
