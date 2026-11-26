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

/** The "À emballer" checklist + "Photo du colis" confirmation, as two client-side steps of one page (no need for the step itself to be a URL — nothing else links directly to the photo step). */
export function MerchantOrderPackingView({ orderId }: MerchantOrderPackingViewProps) {
  const { order, isLoading } = useMerchantOrder(orderId);
  const updateOrder = useUpdateMerchantOrder();
  const updateItem = useUpdateMerchantOrderItem();
  const toast = useToast();
  const router = useRouter();
  const [step, setStep] = useState<MerchantOrderPackingStep>("pack");
  const [photoTaken, setPhotoTaken] = useState(false);

  if (!isLoading && order === null) notFound();
  if (!order) return null;

  const currentOrder = order;
  const allPacked = currentOrder.items.length > 0 && currentOrder.items.every((item) => item.isPacked);

  function handleToggleItem(itemId: string, isPacked: boolean) {
    updateItem.mutate({ orderId: currentOrder.id, itemId, patch: { isPacked } });
  }

  function handleContinueToPhoto() {
    if (currentOrder.status === "a-preparer") {
      updateOrder.mutate({ id: currentOrder.id, patch: { status: "en-preparation" } });
    }
    setStep("photo");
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
      onContinueToPhoto={handleContinueToPhoto}
      photoTaken={photoTaken}
      onSimulatePhoto={() => setPhotoTaken(true)}
      onConfirmReady={handleConfirmReady}
      isSaving={updateOrder.isPending}
    />
  );
}
