"use client";

import { notFound, useRouter } from "next/navigation";

import { useMerchantOrder } from "@/src/hooks/useMerchantOrders";
import { useUpdateMerchantOrder } from "@/src/hooks/useUpdateMerchantOrder";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

import { MerchantOrderPickupTemplate } from "./MerchantOrderPickupTemplate";

export interface MerchantOrderPickupViewProps {
  orderId: string;
}

export function MerchantOrderPickupView({ orderId }: MerchantOrderPickupViewProps) {
  const { order, isLoading } = useMerchantOrder(orderId);
  const updateOrder = useUpdateMerchantOrder();
  const toast = useToast();
  const router = useRouter();

  if (!isLoading && order === null) notFound();
  if (!order) return null;

  const currentOrder = order;

  function handleValidate() {
    updateOrder.mutate(
      { id: currentOrder.id, patch: { status: "termine" } },
      {
        onSuccess: () => {
          toast.show("Retrait validé.", "success");
          router.push(routes.commercant.orders);
        },
      }
    );
  }

  return <MerchantOrderPickupTemplate order={currentOrder} onValidate={handleValidate} isSaving={updateOrder.isPending} />;
}
