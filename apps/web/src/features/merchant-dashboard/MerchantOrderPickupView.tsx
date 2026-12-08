"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import type { MerchantOrder } from "@/src/domain/merchant-orders";
import { useMerchantOrder, useMerchantOrdersPage } from "@/src/hooks/useMerchantOrders";
import { merchantOrderRepository } from "@/src/services/merchant-orders.repository";

import { MerchantOrderPickupTemplate, type MerchantOrderPickupStep } from "./MerchantOrderPickupTemplate";

export interface MerchantOrderPickupViewProps {
  /** Opened from an order ("Valider la remise"): that order is preselected. */
  orderId?: string;
}

/**
 * The counter's handover: the customer's 6-digit code is checked by
 * apps/api (for the selected order, or among the ready ones), the bag is
 * checked against the order, then the handover is confirmed — the code is
 * sent again, apps/api re-checks it and charges a card order.
 */
export function MerchantOrderPickupView({ orderId }: MerchantOrderPickupViewProps) {
  const queryClient = useQueryClient();
  const [now] = useState(() => new Date());
  const [step, setStep] = useState<MerchantOrderPickupStep>("code");
  const [picked, setPicked] = useState<MerchantOrder | null | undefined>(undefined);
  const [verified, setVerified] = useState<{ order: MerchantOrder; pin: string } | null>(null);
  const preselected = useMerchantOrder(orderId ?? "");
  const ready = useMerchantOrdersPage("pret", "", { limit: 6 });

  // The preselected order counts only while it's still ready; the merchant can unselect it.
  const preselectedOrder = orderId && preselected.order?.status === "pret" ? preselected.order : null;
  const selectedOrder = picked === undefined ? preselectedOrder : picked;

  const check = useMutation({
    mutationFn: (pin: string) => merchantOrderRepository.checkPickup({ pin, orderId: selectedOrder?.id }),
    onSuccess: (order, pin) => {
      setVerified({ order, pin });
      setStep("check");
    },
  });
  const complete = useMutation({
    mutationFn: (value: { order: MerchantOrder; pin: string }) => merchantOrderRepository.completePickup(value.order.id, value.pin),
    onSuccess: (order, value) => {
      queryClient.invalidateQueries({ queryKey: ["merchant-orders"] });
      setVerified({ order, pin: value.pin });
      setStep("done");
    },
  });

  function restart() {
    check.reset();
    complete.reset();
    setVerified(null);
    setPicked(null);
    setStep("code");
  }

  return (
    <MerchantOrderPickupTemplate
      step={step}
      readyOrders={ready.orders}
      readyCount={ready.totalCount}
      isLoadingReady={ready.isLoading}
      selectedOrder={selectedOrder}
      onSelectOrder={(order) => {
        check.reset();
        setPicked(order);
      }}
      onCheckCode={(pin) => check.mutate(pin)}
      isChecking={check.isPending}
      checkError={check.error?.message}
      verified={verified}
      onConfirmHandover={() => verified && complete.mutate(verified)}
      isConfirming={complete.isPending}
      confirmError={complete.error?.message}
      onRestart={restart}
      now={now}
    />
  );
}
