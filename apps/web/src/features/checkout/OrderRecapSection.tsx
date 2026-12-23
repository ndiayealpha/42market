import type { ReactNode } from "react";

import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { OrderTotals } from "@/src/components/molecules/OrderTotals/OrderTotals";
import { buildOrderTotals, computeLineTotal, type CartLine } from "@/src/domain/cart";
import { VAT_RATE_PERCENT } from "@/src/lib/constants";
import { formatPrice } from "@/src/lib/format";

import { CheckoutPanel } from "./CheckoutPanel";

export interface OrderRecapSectionProps {
  lines: CartLine[];
  /** `PaymentMethodSelector` + `ConfirmOrderButton` — K6 and K7/K8 share the same `id="validation"` section. */
  children: ReactNode;
}

/**
 * K6 (`id="validation"`, shared with payment/confirm), Figma
 * "Récapitulatif & Paiement". Counting rule: the pastille always reads
 * `lines.length` (distinct line items), never a sum of quantities. Totals
 * still come from the shared `OrderTotals` (same figures as the cart and
 * the order page).
 */
export function OrderRecapSection({ lines, children }: OrderRecapSectionProps) {
  const totals = buildOrderTotals(lines, { vatRatePercent: VAT_RATE_PERCENT, isPaid: false });
  const articleLabel = lines.length === 1 ? "1 article" : `${lines.length} articles`;

  return (
    <CheckoutPanel
      id="validation"
      number={3}
      title="Récapitulatif & Paiement"
      action={<span className="border border-mk-line bg-mk-page px-2.5 py-1 text-xs font-bold text-mk-brown">{articleLabel}</span>}
    >
      <ul className="flex flex-col divide-y divide-mk-line/70 border-t border-mk-line/70">
        {lines.map((line) => (
          <li key={line.id} className="flex items-center gap-3 py-3">
            <ProductImage src={line.image.src} alt={line.image.alt} aspectRatio="1/1" sizes="44px" className="size-11 shrink-0 border border-mk-line/70" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-heading text-sm font-bold text-mk-brown">
                {line.name}
                {line.quantity > 1 ? ` × ${line.quantity}` : ""}
              </p>
              <p className="truncate text-xs text-mk-muted">
                {line.packagingLabel}
                {line.accrocheLabel ? ` • ${line.accrocheLabel}` : ""}
              </p>
            </div>
            <p className="shrink-0 text-sm font-bold text-mk-brown">{formatPrice(computeLineTotal(line))}</p>
          </li>
        ))}
      </ul>
      <OrderTotals lines={totals} className="border border-mk-line/70 bg-mk-page" />
      <div className="mt-5 flex flex-col gap-5">{children}</div>
    </CheckoutPanel>
  );
}
