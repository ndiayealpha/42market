"use client";

import { useQuery } from "@tanstack/react-query";

import type { StoreDetail } from "@/src/domain/store-detail";
import { storeDetailRepository } from "@/src/services/store-detail.repository";

/**
 * Idle while `slug` is empty (e.g. an empty cart has no shop). `initialStore`:
 * the copy the server page already loaded — shown at once instead of an empty
 * page while the client fetches it again.
 */
export function useStoreDetail(slug: string, initialStore?: StoreDetail) {
  const query = useQuery({
    queryKey: ["store-detail", "store", slug],
    queryFn: () => storeDetailRepository.getStore(slug),
    enabled: slug !== "",
    initialData: initialStore,
  });
  return { store: query.data ?? null, isLoading: query.isPending, isError: query.isError, refetch: query.refetch };
}
