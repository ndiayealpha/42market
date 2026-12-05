"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { notFound, useRouter } from "next/navigation";

import { useMerchantOrder } from "@/src/hooks/useMerchantOrders";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";
import { merchantOrderRepository } from "@/src/services/merchant-orders.repository";

import { MerchantOrderPickupTemplate } from "./MerchantOrderPickupTemplate";

export interface MerchantOrderPickupViewProps {
  orderId: string;
}

export function MerchantOrderPickupView({ orderId }: MerchantOrderPickupViewProps) {
  const { order, isLoading } = useMerchantOrder(orderId);
  const queryClient = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const completePickup = useMutation({
    mutationFn: (pin: string) => merchantOrderRepository.completePickup(orderId, pin),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["merchant-orders"] });
      toast.show("Retrait validé.", "success");
      router.push(routes.commercant.orders);
    },
  });

  if (!isLoading && order === null) notFound();
  if (!order) return null;

  return (
    <MerchantOrderPickupTemplate
      order={order}
      onValidate={(pin) => completePickup.mutate(pin)}
      isSaving={completePickup.isPending}
      error={completePickup.error?.message}
    />
  );
}
