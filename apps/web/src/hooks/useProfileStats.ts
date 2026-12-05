"use client";

import { useQuery } from "@tanstack/react-query";

import { profileRepository } from "@/src/services/profile.repository";

export function useProfileStats(userId: string) {
  const query = useQuery({
    queryKey: ["profile", "stats", userId],
    queryFn: () => profileRepository.getStats(userId),
  });
  return { stats: query.data ?? null, isLoading: query.isPending, isError: query.isError };
}
