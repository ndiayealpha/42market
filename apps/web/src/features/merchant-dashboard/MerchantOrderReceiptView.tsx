"use client";

import { notFound } from "next/navigation";
import { useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { computeOrderTotal, formatOrderDayTime, merchantPaymentLabel, type MerchantOrder } from "@/src/domain/merchant-orders";
import { useMerchantOrder } from "@/src/hooks/useMerchantOrders";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { MerchantButton, MerchantButtonLink, MerchantPanel, OrderScreenFallback } from "./MerchantOrderUi";
import { MerchantPageHeader } from "./MerchantPageHeader";

export interface MerchantOrderReceiptViewProps {
  orderId: string;
}

/** Only the receipt is printed (the back-office shell around it is hidden on paper). */
const PRINT_CSS = `@media print {
  body * { visibility: hidden !important; }
  #order-receipt, #order-receipt * { visibility: visible !important; }
  #order-receipt { position: absolute; inset: 0 auto auto 0; width: 100%; box-shadow: none; }
}`;

function Receipt({ order, now }: { order: MerchantOrder; now: Date }) {
  const handedOver = order.items.filter((item) => item.isAvailable);
  const missing = order.items.filter((item) => !item.isAvailable);
  return (
    <MerchantPanel as="article" className="flex flex-col gap-6 p-6 md:p-10">
      <div id="order-receipt" className="flex flex-col gap-6 bg-surface">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-(--merchant-line) pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">Reçu de remise — Click &amp; Collect</p>
            <h2 className="font-heading text-[28px] font-bold text-(--merchant-ink)">#{order.number}</h2>
            <p className="text-[15px] text-foreground">Client : {order.customerName}</p>
          </div>
          <dl className="text-right text-[13px] text-foreground">
            {order.closedAtIso && (
              <>
                <dt className="text-ink-muted">Remise</dt>
                <dd className="font-semibold">{formatOrderDayTime(order.closedAtIso, now)}</dd>
              </>
            )}
            {order.handedOverBy && (
              <>
                <dt className="mt-1 text-ink-muted">Remis par</dt>
                <dd className="font-semibold">{order.handedOverBy}</dd>
              </>
            )}
          </dl>
        </header>

        <table className="w-full text-[15px]">
          <thead>
            <tr className="text-left text-xs uppercase tracking-[0.06em] text-ink-muted">
              <th scope="col" className="pb-2 font-semibold">
                Article
              </th>
              <th scope="col" className="pb-2 text-right font-semibold">
                Qté
              </th>
              <th scope="col" className="pb-2 text-right font-semibold">
                Prix unitaire
              </th>
              <th scope="col" className="pb-2 text-right font-semibold">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {handedOver.map((item) => (
              <tr key={item.id} className="border-t border-(--merchant-line-soft)">
                <td className="py-2 pr-2 text-foreground-strong">
                  {item.name}
                  <span className="block text-xs text-ink-muted">{item.unitLabel}</span>
                </td>
                <td className="py-2 text-right">{item.quantity}</td>
                <td className="py-2 text-right">{formatPrice(item.unitPrice)}</td>
                <td className="py-2 text-right font-semibold">{formatPrice(item.quantity * item.unitPrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {missing.length > 0 && (
          <p className="text-[13px] text-ink-muted">Non remis et non facturés (indisponibles) : {missing.map((item) => `${item.name} ×${item.quantity}`).join(", ")}.</p>
        )}

        <div className="flex items-center justify-between border-t border-(--merchant-line) pt-4">
          <span className="text-[15px] text-foreground">{merchantPaymentLabel(order)}</span>
          <span className="font-heading text-2xl font-bold text-foreground-strong">Total TTC {formatPrice(computeOrderTotal(order))}</span>
        </div>
      </div>
    </MerchantPanel>
  );
}

export function MerchantOrderReceiptView({ orderId }: MerchantOrderReceiptViewProps) {
  const { order, isLoading, isError, refetch } = useMerchantOrder(orderId);
  const [now] = useState(() => new Date());

  if (!isLoading && !isError && order === null) notFound();
  if (!order) return <OrderScreenFallback isError={isError} onRetry={refetch} />;

  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-6 px-4 py-6 sm:px-6 xl:px-0 xl:py-8">
      <style>{PRINT_CSS}</style>
      <MerchantPageHeader title={`Reçu #${order.number}`} backHref={routes.commercant.orderDetail(order.id)} backLabel="Retour au détail de la commande" />
      {order.status === "termine" ? (
        <>
          <Receipt order={order} now={now} />
          <div className="flex justify-end gap-3">
            <MerchantButtonLink href={routes.commercant.orders} tone="soft" size="lg">
              Retour aux commandes
            </MerchantButtonLink>
            <MerchantButton tone="dark" size="lg" icon={<Icon name="printer" size={18} decorative />} onClick={() => window.print()}>
              Imprimer le reçu
            </MerchantButton>
          </div>
        </>
      ) : (
        <MerchantPanel className="flex flex-col items-start gap-4 p-6">
          <p className="text-[15px] text-foreground">Le reçu est disponible une fois la commande remise au client.</p>
          <MerchantButtonLink href={routes.commercant.orderDetail(order.id)} tone="dark">
            Voir la commande
          </MerchantButtonLink>
        </MerchantPanel>
      )}
    </div>
  );
}
