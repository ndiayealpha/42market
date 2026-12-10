"use client";

import type { ShopReadinessDto } from "@42markets/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useToast } from "@/src/providers/toast-provider";
import { shopReadinessRepository } from "@/src/services/shop-readiness.repository";

const KEY = ["merchant-readiness"] as const;

export function useShopReadiness() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const query = useQuery({ queryKey: KEY, queryFn: shopReadinessRepository.get });

  const feedback = (success: string) => ({
    onSuccess: (data: ShopReadinessDto) => {
      queryClient.setQueryData(KEY, data);
      toast.show(success, "success");
    },
    onError: (error: Error) => toast.show(error.message || "L'action n'a pas abouti. Réessayez.", "error"),
  });
  const open = useMutation({ mutationFn: shopReadinessRepository.open, ...feedback("Votre boutique est en ligne : les clients peuvent commander.") });
  const pause = useMutation({ mutationFn: shopReadinessRepository.pause, ...feedback("Commandes en pause : votre boutique reste visible.") });
  const resume = useMutation({ mutationFn: shopReadinessRepository.resume, ...feedback("Vous recevez de nouveau des commandes.") });

  return {
    readiness: query.data ?? null,
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
    open,
    pause,
    resume,
  };
}
