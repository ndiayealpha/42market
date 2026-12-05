"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Dialog } from "@/src/components/molecules/Dialog/Dialog";
import type { FullOrder } from "@/src/domain/orders";
import { useToast } from "@/src/providers/toast-provider";
import { orderTrackingRepository } from "@/src/services/order-tracking.repository";

import { orderQueryKey } from "./useOrderTracking";

export interface CancelOrderCardProps {
  order: FullOrder;
}

/** Shown only while the shop hasn't started preparing (`order.canCancel`, decided by apps/api) — afterwards the customer has to call the shop. */
export function CancelOrderCard({ order }: CancelOrderCardProps) {
  const [isConfirming, setIsConfirming] = useState(false);
  const queryClient = useQueryClient();
  const toast = useToast();
  const cancel = useMutation({
    mutationFn: () => orderTrackingRepository.cancelOrder(order.id),
    onSuccess: (cancelled) => {
      queryClient.setQueryData(orderQueryKey(order.id), cancelled);
      toast.show("Commande annulée.", "success");
    },
    onError: (error) => {
      toast.show(error.message, "error");
      // The shop may have just started: refresh so the button disappears.
      queryClient.invalidateQueries({ queryKey: orderQueryKey(order.id) });
    },
    onSettled: () => setIsConfirming(false),
  });

  if (!order.canCancel || (order.status !== "PREPARING" && order.status !== "AWAITING_PAYMENT")) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-4 py-3">
      <p className="text-sm text-muted-foreground">Un empêchement ? Vous pouvez annuler tant que l&apos;épicerie n&apos;a pas commencé la préparation.</p>
      <Button variant="soft" onClick={() => setIsConfirming(true)} disabled={cancel.isPending}>
        Annuler la commande
      </Button>
      <Dialog open={isConfirming} onClose={() => setIsConfirming(false)} title="Annuler cette commande ?">
        <p className="text-sm text-muted-foreground">
          La commande {order.reference} chez {order.store.name} sera annulée et les articles remis en rayon. Rien ne vous sera facturé{order.payment.method === "online" ? " (l’autorisation sur votre carte est levée)" : ""}.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="soft" onClick={() => setIsConfirming(false)}>
            Garder ma commande
          </Button>
          <Button variant="primary-md" onClick={() => cancel.mutate()} disabled={cancel.isPending}>
            {cancel.isPending ? "Annulation…" : "Oui, annuler"}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
