"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { MerchantStoreProfile } from "@/src/domain/merchant-profile";
import { mockMerchantProfileRepository } from "@/src/services/merchant-profile.repository";

/** Saves the Profil form (name, slogan, address, opening hours, photos) as one patch and invalidates the profile query so the dashboard header picks up the change immediately. */
export function useUpdateMerchantProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (patch: Partial<MerchantStoreProfile>) => mockMerchantProfileRepository.updateProfile(patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["merchant-profile"] });
    },
  });
}
