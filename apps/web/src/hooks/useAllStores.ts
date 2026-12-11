"use client";

import { useQuery } from "@tanstack/react-query";

import { catalogRepository } from "@/src/services/catalog.repository";

export function useAllStores() {
  const query = useQuery({
    queryKey: ["stores", "all"],
    queryFn: () => catalogRepository.getAllStores(),
  });
  return { stores: query.data ?? [], isLoading: query.isPending, isError: query.isError, refetch: query.refetch };
}
