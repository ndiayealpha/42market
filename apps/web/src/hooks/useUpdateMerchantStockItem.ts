"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useToast } from "@/src/providers/toast-provider";
import type { MerchantStockItem } from "@/src/domain/merchant-stock";
import { merchantStockRepository } from "@/src/services/merchant-stock.repository";

/** Covers every mutation the merchant screens need on one item: toggling active, adjusting stock quantity, editing price/promo, setting an anti-gaspi discount/deadline — all just a `Partial<MerchantStockItem>` patch. Invalidates both the list and the single-item query so the stocks list, fiche produit and anti-gaspi screens never show stale data after one of them saves. */
export function useUpdateMerchantStockItem() {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<MerchantStockItem> }) => merchantStockRepository.updateItem(id, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["merchant-stock"] });
    },
    // The API's own message (e.g. « Tous les articles disponibles doivent être emballés… »).
    onError: (error) => toast.show(error.message, "error"),
  });
}
