"use client";

import { useQuery } from "@tanstack/react-query";

import { mockMerchantOrderRepository } from "@/src/services/merchant-orders.repository";

/** All orders, unfiltered — callers derive the filtered list/counts via the pure `domain/merchant-orders` helpers, same split as `useMerchantStock`. */
export function useMerchantOrders() {
  const query = useQuery({
    queryKey: ["merchant-orders", "list"],
    queryFn: () => mockMerchantOrderRepository.getOrders(),
  });

  return {
    orders: query.data ?? [],
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}

export function useMerchantOrder(id: string) {
  const query = useQuery({
    queryKey: ["merchant-orders", "item", id],
    queryFn: () => mockMerchantOrderRepository.getOrder(id),
  });

  return {
    order: query.data ?? null,
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}
