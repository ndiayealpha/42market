"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { merchantPayoutsRepository } from "@/src/services/merchant-payouts.repository";

const PAYOUTS_KEY = ["merchant-payouts"] as const;

/** The active shop's Stripe account status, and the "Actualiser le statut" action (re-read from Stripe by apps/api). */
export function useMerchantPayouts() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: PAYOUTS_KEY, queryFn: () => merchantPayoutsRepository.get() });
  const sync = useMutation({
    mutationFn: () => merchantPayoutsRepository.sync(),
    onSuccess: (data) => queryClient.setQueryData(PAYOUTS_KEY, data),
  });
  return { payouts: query.data ?? null, isLoading: query.isPending, isError: query.isError, refetch: query.refetch, sync };
}
