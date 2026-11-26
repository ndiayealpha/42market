"use client";

import { notFound } from "next/navigation";

import { useMerchantOrder } from "@/src/hooks/useMerchantOrders";

import { MerchantOrderDetailTemplate } from "./MerchantOrderDetailTemplate";

export interface MerchantOrderDetailViewProps {
  orderId: string;
}

export function MerchantOrderDetailView({ orderId }: MerchantOrderDetailViewProps) {
  const { order, isLoading } = useMerchantOrder(orderId);

  if (!isLoading && order === null) notFound();
  if (!order) return null;

  return <MerchantOrderDetailTemplate order={order} />;
}
