"use client";

import { useQuery } from "@tanstack/react-query";

import { mockMerchantProfileRepository } from "@/src/services/merchant-profile.repository";

/** The store profile shown on the dashboard header (greeting, open status) and edited on the Profil screen — one record, same split as `useMerchantStock`. */
export function useMerchantProfile() {
  const query = useQuery({
    queryKey: ["merchant-profile"],
    queryFn: () => mockMerchantProfileRepository.getProfile(),
  });

  return {
    profile: query.data ?? null,
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}
