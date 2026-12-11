"use client";

import { useMutation } from "@tanstack/react-query";

import { Button } from "@/src/components/atoms/Button/Button";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import type { FullOrder } from "@/src/domain/orders";
import { useToast } from "@/src/providers/toast-provider";
import { orderTrackingRepository } from "@/src/services/order-tracking.repository";

export interface PaymentPendingCardProps {
  order: FullOrder;
}

/**
 * Card order not paid yet (status AWAITING_PAYMENT): back to the Stripe
 * page while it's still open. Right after paying, the page shows this for
 * the few seconds Stripe takes to confirm — the tracking poll picks it up.
 */
export function PaymentPendingCard({ order }: PaymentPendingCardProps) {
  const toast = useToast();
  const resume = useMutation({
    mutationFn: () => orderTrackingRepository.resumePayment(order.id),
    onSuccess: (checkoutUrl) => window.location.assign(checkoutUrl),
    onError: (error) => toast.show(error.message, "error"),
  });

  if (order.status !== "AWAITING_PAYMENT") return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3">
      <p className="flex items-start gap-2 text-sm text-foreground-strong">
        <Icon name="credit-card" size={18} className="mt-0.5 shrink-0" decorative />
        <span>
          <strong>Paiement en attente.</strong> Vous venez de payer ? La confirmation arrive dans quelques secondes. Sinon, finalisez le paiement pour
          transmettre la commande à l&apos;épicerie.
        </span>
      </p>
      <Button variant="primary-md" onClick={() => resume.mutate()} disabled={resume.isPending}>
        {resume.isPending ? "Redirection…" : "Reprendre le paiement"}
      </Button>
    </div>
  );
}
