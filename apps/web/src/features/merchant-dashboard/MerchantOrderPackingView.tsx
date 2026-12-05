"use client";

import { notFound, useRouter } from "next/navigation";
import { useState } from "react";

import { useMerchantOrder } from "@/src/hooks/useMerchantOrders";
import { useUpdateMerchantOrder, useUpdateMerchantOrderItem } from "@/src/hooks/useUpdateMerchantOrder";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

import { MerchantOrderPackingTemplate, type MerchantOrderPackingStep } from "./MerchantOrderPackingTemplate";

export interface MerchantOrderPackingViewProps {
  orderId: string;
}

/** The "À emballer" checklist, then a confirmation before marking the order ready — two client-side steps of one page. */
export function MerchantOrderPackingView({ orderId }: MerchantOrderPackingViewProps) {
  const { order, isLoading } = useMerchantOrder(orderId);
  const updateOrder = useUpdateMerchantOrder();
  const updateItem = useUpdateMerchantOrderItem();
  const toast = useToast();
  const router = useRouter();
  const [step, setStep] = useState<MerchantOrderPackingStep>("pack");

  if (!isLoading && order === null) notFound();
  if (!order) return null;

  const currentOrder = order;
  // Same rule as apps/api: every available article packed, and at least one to hand over.
  const available = currentOrder.items.filter((item) => item.isAvailable);
  const allPacked = available.length > 0 && available.every((item) => item.isPacked);

  function handleToggleItem(itemId: string, isPacked: boolean) {
    updateItem.mutate({ orderId: currentOrder.id, itemId, patch: { isPacked } });
  }

  function handleContinue() {
    if (currentOrder.status === "a-preparer") {
      updateOrder.mutate({ id: currentOrder.id, patch: { status: "en-preparation" } });
    }
    setStep("confirm");
  }

  function handleConfirmReady() {
    updateOrder.mutate(
      { id: currentOrder.id, patch: { status: "pret" } },
      {
        onSuccess: () => {
          toast.show("Commande marquée comme prête.", "success");
          router.push(routes.commercant.orders);
        },
      }
    );
  }

  return (
    <MerchantOrderPackingTemplate
      order={currentOrder}
      step={step}
      onToggleItem={handleToggleItem}
      allPacked={allPacked}
      onContinue={handleContinue}
      onBackToPacking={() => setStep("pack")}
      onConfirmReady={handleConfirmReady}
      isSaving={updateOrder.isPending}
    />
  );
}
