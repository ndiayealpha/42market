"use client";

import { useQuery } from "@tanstack/react-query";

import { newArrivalsRepository } from "@/src/services/new-arrivals.repository";

export function useNewArrivalSections() {
  const query = useQuery({
    queryKey: ["new-arrivals", "sections"],
    queryFn: () => newArrivalsRepository.getSections(),
  });
  return { sections: query.data ?? [], isLoading: query.isPending, isError: query.isError, refetch: query.refetch };
}
