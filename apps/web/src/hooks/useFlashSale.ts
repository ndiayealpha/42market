"use client";

import { useQuery } from "@tanstack/react-query";

import { promotionsRepository } from "@/src/services/promotions.repository";

export function useFlashSale(storeSlug: string, enabled = true) {
  const query = useQuery({
    queryKey: ["promotions", "flash-sale", storeSlug],
    queryFn: () => promotionsRepository.getFlashSale(storeSlug),
    enabled,
  });
  return { flashSale: query.data ?? null, isLoading: query.isPending };
}
