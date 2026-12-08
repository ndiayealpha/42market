"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { notFound } from "next/navigation";
import { useState } from "react";

import type { RefusalReasonId } from "@/src/domain/merchant-orders";
import { useMerchantOrder } from "@/src/hooks/useMerchantOrders";
import { useToast } from "@/src/providers/toast-provider";
import { merchantOrderRepository } from "@/src/services/merchant-orders.repository";

import { MerchantOrderRefusalTemplate, type MerchantOrderNotice, type MerchantOrderRefusalStep } from "./MerchantOrderRefusalTemplate";
import { OrderScreenFallback } from "./MerchantOrderUi";

export interface MerchantOrderRefusalViewProps {
  orderId: string;
  /** "articles" opens the article selection directly (packing's "Signaler un produit manquant"). */
  initialStep?: "reason" | "items";
}

/**
 * "Motif du refus" → "Produits indisponibles" → "Message envoyé". Nothing
 * is written before the merchant confirms: then either the selected
 * articles are marked unavailable (the order goes on, the customer is
 * told), or the order is refused with its reason (customer told too).
 */
export function MerchantOrderRefusalView({ orderId, initialStep = "reason" }: MerchantOrderRefusalViewProps) {
  const { order, isLoading, isError, refetch } = useMerchantOrder(orderId);
  const queryClient = useQueryClient();
  const toast = useToast();
  const [step, setStep] = useState<MerchantOrderRefusalStep>(initialStep);
  // The recommended reason comes preselected (it only leads to the article selection, nothing is sent yet).
  const [selectedReasonId, setSelectedReasonId] = useState<RefusalReasonId | null>("produits-manquants");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<MerchantOrderNotice | null>(null);

  const send = useMutation({
    mutationFn: async (action: { kind: "refuse"; reasonId: RefusalReasonId } | { kind: "unavailable"; itemIds: string[] }) =>
      action.kind === "refuse"
        ? merchantOrderRepository.updateOrder(orderId, { status: "refuse", refusalReasonId: action.reasonId })
        : merchantOrderRepository.markItemsUnavailable(orderId, action.itemIds),
    onSuccess: (next) => {
      queryClient.setQueryData(["merchant-orders", "item", orderId], next);
      queryClient.invalidateQueries({ queryKey: ["merchant-orders"] });
      setStep("sent");
    },
    onError: (error) => toast.show(error.message, "error"),
  });

  if (!isLoading && !isError && order === null) notFound();
  if (!order) return <OrderScreenFallback isError={isError} onRetry={refetch} />;

  const currentOrder = order;
  // Articles already marked unavailable stay in the selection (they can't be un-marked here).
  const unavailableItemIds = new Set([...picked, ...currentOrder.items.filter((item) => !item.isAvailable).map((item) => item.id)]);

  function handleRefuse(reasonId: RefusalReasonId) {
    setNotice({ kind: "refused", items: [], reasonId });
    send.mutate({ kind: "refuse", reasonId });
  }

  function handleInformCustomer() {
    const selected = currentOrder.items.filter((item) => unavailableItemIds.has(item.id));
    if (selected.length === currentOrder.items.length) {
      handleRefuse("produits-manquants");
      return;
    }
    const newlyMissing = selected.filter((item) => item.isAvailable);
    setNotice({ kind: "items-unavailable", items: newlyMissing, reasonId: "produits-manquants" });
    send.mutate({ kind: "unavailable", itemIds: newlyMissing.map((item) => item.id) });
  }

  return (
    <MerchantOrderRefusalTemplate
      order={currentOrder}
      step={step}
      onStepChange={setStep}
      selectedReasonId={selectedReasonId}
      onSelectReason={setSelectedReasonId}
      unavailableItemIds={unavailableItemIds}
      onToggleUnavailable={(itemId) =>
        setPicked((current) => {
          const next = new Set(current);
          if (next.has(itemId)) next.delete(itemId);
          else next.add(itemId);
          return next;
        })
      }
      onRefuse={() => selectedReasonId && handleRefuse(selectedReasonId)}
      onInformCustomer={handleInformCustomer}
      isSaving={send.isPending}
      notice={notice}
    />
  );
}
