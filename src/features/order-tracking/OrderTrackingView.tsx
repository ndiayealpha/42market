"use client";

import { useEffect, useRef, useState } from "react";

import { REMINDER_LEAD_MINUTES, type FullOrder } from "@/src/domain/orders";
import { useSendPickupReminder } from "@/src/hooks/useSendPickupReminder";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

import { OrderTrackingTemplate } from "./OrderTrackingTemplate";
import { useOrderTracking } from "./useOrderTracking";

export interface OrderTrackingViewProps {
  initialOrder: FullOrder;
}

/**
 * The one client boundary for Page S: polls `order` live and keeps the
 * "now" used for relative-time/pickup-window labels fresh. Seeded from
 * server-known data (not `new Date()`) so the first client render matches
 * SSR exactly — a 30s interval keeps it current afterwards.
 *
 * Also dispatches N5's automatic pickup reminder (mocked — see
 * `useSendPickupReminder`) the first time `now` crosses the reminder
 * instant for this order; `remindedOrderIds` guards against re-firing on
 * every later tick once it's gone out (the repository itself is also
 * idempotent, keyed by order id, so remounting this view can't double-send).
 */
export function OrderTrackingView({ initialOrder }: OrderTrackingViewProps) {
  const { order } = useOrderTracking(initialOrder.id, initialOrder);
  const [now, setNow] = useState(() => new Date(initialOrder.lastUpdatedIso));
  const sendReminder = useSendPickupReminder();
  const toast = useToast();
  const remindedOrderIds = useRef(new Set<string>());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (order.status !== "preparing" && order.status !== "ready") return;
    if (remindedOrderIds.current.has(order.id)) return;

    const reminderAt = new Date(new Date(order.pickupWindow.endIso).getTime() - REMINDER_LEAD_MINUTES * 60_000);
    if (now < reminderAt) return;

    remindedOrderIds.current.add(order.id);
    sendReminder.mutate(
      {
        orderId: order.id,
        storeName: order.store.name,
        orderReference: order.reference,
        reminderAtIso: reminderAt.toISOString(),
        href: routes.main.orderDetail(order.id),
      },
      {
        onSuccess: ({ sent }) => {
          if (sent) toast.show(`E-mail envoyé : votre commande vous attend chez ${order.store.name}.`, "success");
        },
      }
    );
  }, [order, now, sendReminder, toast]);

  return <OrderTrackingTemplate order={order} now={now} />;
}
