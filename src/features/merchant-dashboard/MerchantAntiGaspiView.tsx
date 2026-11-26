"use client";

import { notFound } from "next/navigation";
import { useState } from "react";

import { buildAntiGaspiDeadlineOptions, getAntiGaspiDiscountPercents } from "@/src/domain/merchant-stock";
import { useMerchantStockItem } from "@/src/hooks/useMerchantStock";
import { useUpdateMerchantStockItem } from "@/src/hooks/useUpdateMerchantStockItem";
import { useToast } from "@/src/providers/toast-provider";

import { MerchantAntiGaspiTemplate } from "./MerchantAntiGaspiTemplate";

export interface MerchantAntiGaspiViewProps {
  itemId: string;
  now: Date;
}

/** Thin container for the anti-gaspi "deadline + remise express" flow — confirming applies the chosen discount and expiration as a real patch on the item (reusing the same mutation the fiche produit and stocks-list screens use). */
export function MerchantAntiGaspiView({ itemId, now }: MerchantAntiGaspiViewProps) {
  const { item, isLoading } = useMerchantStockItem(itemId);
  const updateItem = useUpdateMerchantStockItem();
  const toast = useToast();

  const deadlineOptions = buildAntiGaspiDeadlineOptions(now);
  const [selectedDeadlineId, setSelectedDeadlineId] = useState(deadlineOptions[1].id);
  const [selectedDiscountPercent, setSelectedDiscountPercent] = useState(getAntiGaspiDiscountPercents()[2]);

  if (!isLoading && item === null) notFound();
  if (!item) return null;

  const stockItem = item;

  function handleConfirm() {
    const deadline = deadlineOptions.find((option) => option.id === selectedDeadlineId);
    updateItem.mutate(
      {
        id: stockItem.id,
        patch: {
          discountPercent: selectedDiscountPercent,
          compareAtPrice: stockItem.compareAtPrice ?? stockItem.price,
          isPromo: true,
          isShortDated: true,
          expirationDateIso: deadline?.dateIso,
        },
      },
      { onSuccess: () => toast.show("Remise express appliquée.", "success") }
    );
  }

  return (
    <MerchantAntiGaspiTemplate
      item={stockItem}
      deadlineOptions={deadlineOptions}
      selectedDeadlineId={selectedDeadlineId}
      onSelectDeadline={setSelectedDeadlineId}
      selectedDiscountPercent={selectedDiscountPercent}
      onSelectDiscount={setSelectedDiscountPercent}
      onConfirm={handleConfirm}
      isSaving={updateItem.isPending}
    />
  );
}
