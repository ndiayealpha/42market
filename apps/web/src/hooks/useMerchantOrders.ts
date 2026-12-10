"use client";

import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";

import type { OrderFilter, OrderListFilters } from "@/src/domain/merchant-orders";
import { merchantOrderRepository } from "@/src/services/merchant-orders.repository";

/**
 * One Commandes chip, paged and searched by apps/api ("Afficher plus" loads
 * the next page). Every key lives under "merchant-orders", so an order
 * update (or a shop switch) refreshes lists and stats alike.
 */
export function useMerchantOrdersPage(filter: OrderFilter, search = "", options: { limit?: number; enabled?: boolean } = {}) {
  const query = useInfiniteQuery({
    queryKey: ["merchant-orders", "list", filter, search.trim(), options.limit ?? null],
    enabled: options.enabled ?? true,
    queryFn: ({ pageParam }) => merchantOrderRepository.getOrdersPage({ filter, search, cursor: pageParam, limit: options.limit }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });

  return {
    orders: query.data?.pages.flatMap((page) => page.orders) ?? [],
    totalCount: query.data?.pages[0]?.totalCount ?? 0,
    isLoading: query.isPending,
    isError: query.isError,
    hasMore: Boolean(query.hasNextPage),
    isLoadingMore: query.isFetchingNextPage,
    loadMore: () => query.fetchNextPage(),
    refetch: query.refetch,
  };
}

/**
 * One numbered page of the Commandes screen (chip + search + filters
 * panel), paged by apps/api — the previous page stays on screen while the
 * next one loads.
 */
export function useMerchantOrdersPaged(filter: OrderFilter, search: string, filters: OrderListFilters, page: number, pageSize: number) {
  const query = useQuery({
    queryKey: ["merchant-orders", "paged", filter, search.trim(), filters.slot, filters.states.join(","), page, pageSize],
    queryFn: () =>
      merchantOrderRepository.getOrdersPage({ filter, search, slot: filters.slot, states: filters.states, cursor: (page - 1) * pageSize, limit: pageSize }),
    placeholderData: keepPreviousData,
  });

  return {
    orders: query.data?.orders ?? [],
    totalCount: query.data?.totalCount ?? 0,
    slotCounts: query.data?.slotCounts ?? null,
    isLoading: query.isPending,
    isFetching: query.isFetching,
    isError: query.isError,
    refetch: query.refetch,
  };
}

/** Chip counts, today's revenue and the low-stock count — computed server-side over the whole shop. */
/** `pollEveryMs`: keeps re-reading, hidden tab included (the new-order alerts rely on it). */
export function useMerchantStats(options: { enabled?: boolean; pollEveryMs?: number } = {}) {
  const query = useQuery({
    queryKey: ["merchant-orders", "stats"],
    enabled: options.enabled ?? true,
    ...(options.pollEveryMs ? { refetchInterval: options.pollEveryMs, refetchIntervalInBackground: true } : {}),
    queryFn: () => merchantOrderRepository.getStats(),
  });

  return {
    stats: query.data ?? null,
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}

export function useMerchantOrder(id: string, options: { enabled?: boolean } = {}) {
  const query = useQuery({
    queryKey: ["merchant-orders", "item", id],
    enabled: (options.enabled ?? true) && id !== "",
    queryFn: () => merchantOrderRepository.getOrder(id),
  });

  return {
    order: query.data ?? null,
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}
