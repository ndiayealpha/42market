"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { ordersRepository } from "@/src/services/orders.repository";

/** The Profile page's preview: the few latest orders, plus the total for "Voir toutes mes commandes (N)". */
export function useOrderHistory(userId: string, options: { limit?: number } = {}) {
  const limit = options.limit ?? 3;
  const query = useQuery({
    queryKey: ["orders", "history", userId, "preview", limit],
    queryFn: () => ordersRepository.getOrderHistory({ limit }),
  });
  return {
    entries: query.data?.entries ?? [],
    totalCount: query.data?.totalCount ?? 0,
    isLoading: query.isPending,
    isError: query.isError,
  };
}

/** "Mes commandes": newest first, one page at a time. */
export function useOrderHistoryPages(userId: string) {
  const query = useInfiniteQuery({
    queryKey: ["orders", "history", userId, "pages"],
    queryFn: ({ pageParam }) => ordersRepository.getOrderHistory({ cursor: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
  return {
    entries: query.data?.pages.flatMap((page) => page.entries) ?? [],
    totalCount: query.data?.pages[0]?.totalCount ?? 0,
    isLoading: query.isPending,
    isError: query.isError,
    hasMore: Boolean(query.hasNextPage),
    isLoadingMore: query.isFetchingNextPage,
    loadMore: () => query.fetchNextPage(),
  };
}
