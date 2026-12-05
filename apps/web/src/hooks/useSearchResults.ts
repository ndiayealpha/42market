"use client";

import { useQuery } from "@tanstack/react-query";

import type { SearchFiltersState } from "@/src/domain/search";
import { searchRepository } from "@/src/services/search.repository";

/** Thin `useQuery` wrapper, same shape as the rest of the repo's data hooks — key includes every filter so a new URL state always refetches. */
export function useSearchResults(query: string, filters: SearchFiltersState) {
  const result = useQuery({
    queryKey: ["search", query, filters.promoOnly, filters.storeSlug, filters.sort],
    queryFn: () => searchRepository.search(query, filters),
  });

  return {
    summary: result.data,
    isLoading: result.isPending,
    isError: result.isError,
    refetch: result.refetch,
  };
}
