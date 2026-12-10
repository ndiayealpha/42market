"use client";

import { notFound, useRouter } from "next/navigation";
import { useState } from "react";

import { useMerchantOrder } from "@/src/hooks/useMerchantOrders";
import { useUpdateMerchantOrder } from "@/src/hooks/useUpdateMerchantOrder";
import { routes } from "@/src/lib/routing/routes";

import { MerchantOrderDetailTemplate } from "./MerchantOrderDetailTemplate";
import { OrderScreenFallback } from "./MerchantOrderUi";

export interface MerchantOrderDetailViewProps {
  orderId: string;
}

export function MerchantOrderDetailView({ orderId }: MerchantOrderDetailViewProps) {
  const { order, isLoading, isError, refetch } = useMerchantOrder(orderId);
  const updateOrder = useUpdateMerchantOrder();
  const acceptOrder = useUpdateMerchantOrder();
  const router = useRouter();
  const [now] = useState(() => new Date());

  if (!isLoading && !isError && order === null) notFound();
  if (!order) return <OrderScreenFallback isError={isError} onRetry={refetch} />;

  function handleAccept() {
    // Already started (another device)? Just open the checklist.
    if (order?.status !== "a-accepter" && order?.status !== "a-preparer") return router.push(routes.commercant.orderPacking(orderId));
    updateOrder.mutate({ id: orderId, patch: { status: "en-preparation" } }, { onSuccess: () => router.push(routes.commercant.orderPacking(orderId)) });
  }

  /** Accepted, prepared later: the order stays on this screen, now "À préparer". */
  function handleAcceptOnly() {
    acceptOrder.mutate({ id: orderId, patch: { status: "a-preparer" } }, { onSuccess: () => refetch() });
  }

  return (
    <MerchantOrderDetailTemplate
      order={order}
      now={now}
      onAccept={handleAccept}
      isAccepting={updateOrder.isPending}
      onAcceptOnly={handleAcceptOnly}
      isAcceptingOnly={acceptOrder.isPending}
    />
  );
}
