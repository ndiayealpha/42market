"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchHomePromos } from "@/src/services/home-promos.repository";

export function useHomePromos() {
  const query = useQuery({ queryKey: ["home-promos"], queryFn: fetchHomePromos, staleTime: 60_000 });
  return { data: query.data, isLoading: query.isPending, isError: query.isError };
}
