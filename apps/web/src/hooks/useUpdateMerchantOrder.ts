"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useToast } from "@/src/providers/toast-provider";
import type { MerchantOrder, MerchantOrderItem } from "@/src/domain/merchant-orders";
import { merchantOrderRepository } from "@/src/services/merchant-orders.repository";

/** Order-level patch (status transitions, setting a `refusalReasonId`) — never touches `items` directly, see `useUpdateMerchantOrderItem`. */
export function useUpdateMerchantOrder() {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Omit<MerchantOrder, "id" | "items">> }) => merchantOrderRepository.updateOrder(id, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["merchant-orders"] });
    },
    // The API's own message (e.g. « Tous les articles disponibles doivent être emballés… »).
    onError: (error) => toast.show(error.message, "error"),
  });
}

/** One order item's patch (toggling `isAvailable` for the refusal flow, `isPacked` for the emballage checklist). */
export function useUpdateMerchantOrderItem() {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: ({ orderId, itemId, patch }: { orderId: string; itemId: string; patch: Partial<MerchantOrderItem> }) =>
      merchantOrderRepository.updateOrderItem(orderId, itemId, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["merchant-orders"] });
    },
    // The API's own message (e.g. « Tous les articles disponibles doivent être emballés… »).
    onError: (error) => toast.show(error.message, "error"),
  });
}
