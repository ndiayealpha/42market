"use client";

import { useQuery } from "@tanstack/react-query";

import { profileRepository } from "@/src/services/profile.repository";

export function useReferenceStore(userId: string) {
  const query = useQuery({
    queryKey: ["profile", "reference-store", userId],
    queryFn: () => profileRepository.getReferenceStore(userId),
  });
  return { store: query.data ?? null, isLoading: query.isPending, isError: query.isError, refetch: query.refetch };
}
