"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { StockFilter } from "@/src/domain/merchant-stock";

import { merchantStockRepository } from "@/src/services/merchant-stock.repository";
import { useToast } from "@/src/providers/toast-provider";

/**
 * One Stocks chip, paged by apps/api (24 products a page; the next page
 * loads when the list's end scrolls into view). Keys live under
 * "merchant-stock", so any product update refreshes them.
 */
export function useMerchantStockPage(filter: StockFilter, search = "", options: { limit?: number } = {}) {
  const query = useInfiniteQuery({
    queryKey: ["merchant-stock", "list", filter, search.trim(), options.limit ?? null],
    queryFn: ({ pageParam }) => merchantStockRepository.getPage({ filter, search, cursor: pageParam, limit: options.limit }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });

  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    totalCount: query.data?.pages[0]?.totalCount ?? 0,
    counts: query.data?.pages[0]?.counts ?? null,
    isLoading: query.isPending,
    isError: query.isError,
    hasMore: Boolean(query.hasNextPage),
    isLoadingMore: query.isFetchingNextPage,
    isLoadMoreError: query.isFetchNextPageError,
    loadMore: () => query.fetchNextPage(),
    refetch: query.refetch,
  };
}

export function useMerchantStockItem(id: string) {
  const query = useQuery({
    queryKey: ["merchant-stock", "item", id],
    queryFn: () => merchantStockRepository.getItem(id),
  });

  return {
    item: query.data ?? null,
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}

/** Stocks › Date courte: potential revenue, items on sale, followers, and the flash-sale alert to them. */
export function useMerchantAntiGaspi(options: { enabled?: boolean } = {}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const summary = useQuery({
    queryKey: ["merchant-stock", "anti-gaspi"],
    enabled: options.enabled ?? true,
    queryFn: () => merchantStockRepository.getAntiGaspiSummary(),
  });
  const alert = useMutation({
    mutationFn: () => merchantStockRepository.sendFlashAlert(),
    onSuccess: ({ notifiedCount, summary: next }) => {
      queryClient.setQueryData(["merchant-stock", "anti-gaspi"], next);
      toast.show(
        notifiedCount > 0 ? `${notifiedCount} client${notifiedCount > 1 ? "s" : ""} alerté${notifiedCount > 1 ? "s" : ""} dans l'application.` : "Aucun client n'a encore votre épicerie en favori.",
        notifiedCount > 0 ? "success" : "info"
      );
    },
    onError: (error) => toast.show(error.message, "error"),
  });
  return { summary: summary.data ?? null, sendAlert: () => alert.mutate(), isSending: alert.isPending };
}
