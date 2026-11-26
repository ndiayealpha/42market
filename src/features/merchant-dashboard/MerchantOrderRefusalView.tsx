"use client";

import { notFound } from "next/navigation";
import { useState } from "react";

import type { RefusalReasonId } from "@/src/domain/merchant-orders";
import { useMerchantOrder } from "@/src/hooks/useMerchantOrders";
import { useUpdateMerchantOrder, useUpdateMerchantOrderItem } from "@/src/hooks/useUpdateMerchantOrder";

import { MerchantOrderRefusalTemplate, type MerchantOrderRefusalStep } from "./MerchantOrderRefusalTemplate";

export interface MerchantOrderRefusalViewProps {
  orderId: string;
}

/** The "Produits indisponibles" → "Motif du refus" → confirmation wizard, as three client-side steps of one page. Item availability is only persisted once the refusal is confirmed — a merchant backing out mid-flow leaves the order untouched. */
export function MerchantOrderRefusalView({ orderId }: MerchantOrderRefusalViewProps) {
  const { order, isLoading } = useMerchantOrder(orderId);
  const updateOrder = useUpdateMerchantOrder();
  const updateItem = useUpdateMerchantOrderItem();
  const [step, setStep] = useState<MerchantOrderRefusalStep>("items");
  const [unavailableItemIds, setUnavailableItemIds] = useState<Set<string>>(new Set());
  const [selectedReasonId, setSelectedReasonId] = useState<RefusalReasonId | null>(null);

  if (!isLoading && order === null) notFound();
  if (!order) return null;

  const currentOrder = order;

  function handleToggleUnavailable(itemId: string, isUnavailable: boolean) {
    setUnavailableItemIds((current) => {
      const next = new Set(current);
      if (isUnavailable) next.add(itemId);
      else next.delete(itemId);
      return next;
    });
  }

  function handleConfirmRefusal() {
    if (!selectedReasonId) return;
    unavailableItemIds.forEach((itemId) => {
      updateItem.mutate({ orderId: currentOrder.id, itemId, patch: { isAvailable: false } });
    });
    updateOrder.mutate({ id: currentOrder.id, patch: { status: "refuse", refusalReasonId: selectedReasonId } }, { onSuccess: () => setStep("confirmed") });
  }

  return (
    <MerchantOrderRefusalTemplate
      order={currentOrder}
      step={step}
      unavailableItemIds={unavailableItemIds}
      onToggleUnavailable={handleToggleUnavailable}
      onContinueToReason={() => setStep("reason")}
      selectedReasonId={selectedReasonId}
      onSelectReason={setSelectedReasonId}
      onJumpToItems={() => setStep("items")}
      onConfirmRefusal={handleConfirmRefusal}
      isSaving={updateOrder.isPending}
    />
  );
}
