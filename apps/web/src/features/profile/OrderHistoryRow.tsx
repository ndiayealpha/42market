import Link from "next/link";

import { buttonVariants } from "@/src/components/atoms/Button/button.variants";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import type { OrderHistoryEntry } from "@/src/domain/orders";
import { getOrderStatusConfig } from "@/src/domain/orders";
import { formatLongDate, formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { OrderStatusPill } from "./OrderStatusPill";

export interface OrderHistoryRowProps {
  entry: OrderHistoryEntry;
}

/** One past order: opens its detail page (tracking, QR, review), with the receipt once paid and "Donner mon avis" once collected. */
export function OrderHistoryRow({ entry }: OrderHistoryRowProps) {
  const detailHref = routes.main.orderDetail(entry.id);
  const canReview = entry.status === "COMPLETED" && !entry.hasReview;

  return (
    <li className="relative flex flex-wrap items-center justify-between gap-3 rounded-xl border border-catalog-line px-4 py-3 hover:bg-mk-page focus-within:ring-2 focus-within:ring-mk-brown">
      <div className="flex min-w-0 items-center gap-3">
        <OrderStatusPill status={entry.status} />
        <div className="min-w-0">
          <p className="text-sm font-bold text-foreground-strong">
            {/* Stretched link: the whole row opens the order; the buttons below sit above it. */}
            <Link href={detailHref} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
              {entry.reference}
            </Link>{" "}
            <span className="font-normal text-muted-foreground">• {formatLongDate(entry.dateIso)}</span>
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {entry.storeName} • {entry.fulfillmentLabel} — {getOrderStatusConfig(entry.status).label}
          </p>
        </div>
      </div>

      <div className="relative z-10 flex flex-wrap items-center gap-3">
        <span className="text-sm font-bold text-foreground-strong">{formatPrice(entry.amount)}</span>
        {canReview && (
          <Link href={`${detailHref}#avis`} className={buttonVariants("soft", true)}>
            Donner mon avis
            <Icon name="star" size={14} className="ml-1" decorative />
          </Link>
        )}
        {entry.isPaid ? (
          // Real file download (route handler sets Content-Disposition) — a plain anchor styled like `Button`, not the component itself, since this isn't a JS action.
          <a href={routes.api.orderReceipt(entry.id)} download className={buttonVariants("soft", true)}>
            Reçu fiscal (PDF)
            <Icon name="archive" size={14} className="ml-1" decorative />
          </a>
        ) : (
          <span title="Le reçu fiscal est disponible une fois la commande réglée." className={`${buttonVariants("soft", true)} cursor-not-allowed opacity-50`}>
            Reçu fiscal (PDF)
          </span>
        )}
      </div>
    </li>
  );
}
