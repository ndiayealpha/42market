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

/** "Bons plans 100" / "Nouveautés 12" — undefined while loading or on error (the badge is then left out). */
export function useStoreProductCount(storeSlug: string, filter: NonNullable<ProductsQuery["filter"]>) {
  const query = useQuery({
    queryKey: ["catalog", "store-product-count", storeSlug, filter],
    queryFn: () => storeCatalogRepository.countProducts(storeSlug, filter),
  });
  return query.data;
}
