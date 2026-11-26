"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { MerchantOrder, MerchantOrderItem } from "@/src/domain/merchant-orders";
import { mockMerchantOrderRepository } from "@/src/services/merchant-orders.repository";

/** Order-level patch (status transitions, setting a `refusalReasonId`) — never touches `items` directly, see `useUpdateMerchantOrderItem`. */
export function useUpdateMerchantOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Omit<MerchantOrder, "id" | "items">> }) => mockMerchantOrderRepository.updateOrder(id, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["merchant-orders"] });
    },
  });
}

/** One order item's patch (toggling `isAvailable` for the refusal flow, `isPacked` for the emballage checklist). */
export function useUpdateMerchantOrderItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orderId, itemId, patch }: { orderId: string; itemId: string; patch: Partial<MerchantOrderItem> }) =>
      mockMerchantOrderRepository.updateOrderItem(orderId, itemId, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["merchant-orders"] });
    },
  });
}
