"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useToast } from "@/src/providers/toast-provider";
import type { MerchantStoreProfile } from "@/src/domain/merchant-profile";
import { merchantProfileRepository } from "@/src/services/merchant-profile.repository";

/** Saves the Profil form (name, slogan, address, opening hours, photos) as one patch and invalidates the profile query so the dashboard header picks up the change immediately. */
export function useUpdateMerchantProfile() {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: (patch: Partial<MerchantStoreProfile>) => merchantProfileRepository.updateProfile(patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["merchant-profile"] });
    },
    // The API's own message (e.g. « Tous les articles disponibles doivent être emballés… »).
    onError: (error) => toast.show(error.message, "error"),
  });
}
