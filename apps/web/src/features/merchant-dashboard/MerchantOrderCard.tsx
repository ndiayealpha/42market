import Link from "next/link";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { computeOrderedTotal, computeOrderTotal, formatOrderDayTime, merchantPaymentLabel, pluralize, type MerchantOrder } from "@/src/domain/merchant-orders";
import { formatPrice, formatRelativeTime, formatTime } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { MerchantOrderIcon } from "./MerchantOrderIcons";
import { MerchantButtonLink, OrderAvatar, OrderPill, OrderStatusCell } from "./MerchantOrderUi";

export interface MerchantOrderCardProps {
  order: MerchantOrder;
  now: Date;
}

/** "4 articles • 23,00 € • Prêt depuis 14h15" — what the counter needs, from the order itself. */
function metaLine(order: MerchantOrder, now: Date): string {
  // A closed-without-handover order shows what had been ordered.
  const parts = [pluralize(order.items.length, "article"), formatPrice(order.status === "refuse" ? computeOrderedTotal(order) : computeOrderTotal(order))];
  if (order.status === "pret") parts.push(order.readyAtIso ? `Prêt depuis ${formatTime(order.readyAtIso)}` : `Retrait ${formatTime(order.pickupAtIso)}`);
  else if (order.status === "termine" || order.status === "refuse") {
    if (order.closedAtIso) parts.push(`${order.status === "termine" ? "Retirée" : "Clôturée"} ${formatOrderDayTime(order.closedAtIso, now).toLowerCase()}`);
  } else parts.push(`${formatRelativeTime(order.receivedAtIso, now)} · Retrait ${formatTime(order.pickupAtIso)}`);
  return parts.join(" • ");
}

function Actions({ order }: { order: MerchantOrder }) {
  const detail = (
    <MerchantButtonLink href={routes.commercant.orderDetail(order.id)} tone="soft" className="h-10 flex-1 text-[15px] md:flex-none">
      Voir détail
    </MerchantButtonLink>
  );
  switch (order.status) {
    case "pret":
      return (
        <>
          {detail}
          <MerchantButtonLink href={routes.commercant.orderPickup(order.id)} tone="dark" icon={<MerchantOrderIcon name="handover" size={18} />} className="h-10 flex-1 text-[15px] md:flex-none">
            Valider Remise
          </MerchantButtonLink>
        </>
      );
    case "a-accepter":
      return (
        <MerchantButtonLink href={routes.commercant.orderDetail(order.id)} tone="dark" icon={<MerchantOrderIcon name="check" size={16} />} className="h-10 flex-1 md:flex-none">
          Accepter
        </MerchantButtonLink>
      );
    case "a-preparer":
      return (
        <MerchantButtonLink href={routes.commercant.orderDetail(order.id)} tone="dark" icon={<Icon name="package" size={16} decorative />} className="h-10 flex-1 md:flex-none">
          Préparer
        </MerchantButtonLink>
      );
    case "en-preparation":
      return (
        <MerchantButtonLink href={routes.commercant.orderPacking(order.id)} tone="soft" icon={<Icon name="play" size={12} decorative />} className="h-10 flex-1 md:flex-none">
          Continuer
        </MerchantButtonLink>
      );
    case "termine":
      return (
        <>
          {detail}
          <MerchantButtonLink href={routes.commercant.orderReceipt(order.id)} tone="soft" icon={<MerchantOrderIcon name="receipt" size={14} />} className="h-10 flex-1 md:flex-none">
            Reçu
          </MerchantButtonLink>
        </>
      );
    case "refuse":
      return detail;
  }
}

/**
 * One order as a card: the "Commandes prêtes" rows (Figma 218-3578) at
 * every width, and every other tab on phones (the table needs room). The
 * name is a link to the detail; the actions sit beside it.
 */
export function MerchantOrderCard({ order, now }: MerchantOrderCardProps) {
  return (
    <article className={`flex flex-col gap-4 bg-surface p-5 md:flex-row md:items-center md:gap-6 md:px-6 md:py-6 ${order.isUrgent ? "border-l-4 border-catalog-danger" : ""}`}>
      <div className="flex min-w-0 flex-1 items-start gap-4 md:items-center">
        <span className="hidden md:block">
          <OrderAvatar name={order.customerName} size={56} className="border border-(--merchant-line) bg-surface" />
        </span>
        <span className="md:hidden">
          <OrderAvatar name={order.customerName} size={40} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link href={routes.commercant.orderDetail(order.id)} className="font-heading text-lg font-semibold leading-6 text-foreground-strong hover:underline">
              {order.customerName}
            </Link>
            <span className={`text-xs font-semibold ${order.isUrgent ? "text-catalog-danger" : "text-ink-muted"}`}>#{order.number}</span>
            {order.status === "pret" ? (
              <OrderPill tone="ready" icon={<MerchantOrderIcon name="check" size={12} />}>
                Prêt
              </OrderPill>
            ) : (
              <OrderStatusCell order={order} />
            )}
            {order.isUrgent && (
              <OrderPill tone="danger" icon={<MerchantOrderIcon name="warning" size={12} />} className="uppercase">
                Urgent
              </OrderPill>
            )}
          </div>
          <p className="text-[15px] text-ink-muted">{metaLine(order, now)}</p>
          {order.paymentMethod === "ONLINE" && <p className="text-xs text-ink-muted">{merchantPaymentLabel(order)}</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 md:flex-nowrap">
        {order.status === "pret" && order.packingPhoto && (
          <OrderPill tone="neutral" icon={<MerchantOrderIcon name="camera" size={14} className="text-catalog-success" />} className="bg-auth-input-tint py-1.5 font-normal text-foreground">
            Preuve photo OK
          </OrderPill>
        )}
        <Actions order={order} />
      </div>
    </article>
  );
}
