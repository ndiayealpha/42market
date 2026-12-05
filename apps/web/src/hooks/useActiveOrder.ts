"use client";

import { useQuery } from "@tanstack/react-query";

import { ordersRepository } from "@/src/services/orders.repository";

export function useActiveOrder(userId: string) {
  const query = useQuery({
    queryKey: ["orders", "active", userId],
    queryFn: () => ordersRepository.getActiveOrder(),
  });
  return { order: query.data ?? null, isLoading: query.isPending, isError: query.isError };
}
