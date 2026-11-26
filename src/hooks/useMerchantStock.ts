"use client";

import { useQuery } from "@tanstack/react-query";

import { mockMerchantStockRepository } from "@/src/services/merchant-stock.repository";

/** All items, unfiltered — callers derive the filtered list/counts via the pure `domain/merchant-stock` helpers, same split as `useNotificationsFeed` + `getNotificationBadge`. */
export function useMerchantStock() {
  const query = useQuery({
    queryKey: ["merchant-stock", "items"],
    queryFn: () => mockMerchantStockRepository.getItems(),
  });

  return {
    items: query.data ?? [],
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}

export function useMerchantStockItem(id: string) {
  const query = useQuery({
    queryKey: ["merchant-stock", "item", id],
    queryFn: () => mockMerchantStockRepository.getItem(id),
  });

  return {
    item: query.data ?? null,
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}
