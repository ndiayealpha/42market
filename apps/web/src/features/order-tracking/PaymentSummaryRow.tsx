import { Badge, type BadgeColor } from "@/src/components/atoms/Badge/Badge";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { describeCardPayment, type FullOrder } from "@/src/domain/orders";
import { formatPrice } from "@/src/lib/format";

export interface PaymentSummaryRowProps {
  payment: FullOrder["payment"];
  /** Nothing is due on a cancelled order paid on site: no "à régler au retrait". */
  isCancelled?: boolean;
}

/** The beige payment-method panel under S6's totals: card payment state, or "à régler au retrait". */
export function PaymentSummaryRow({ payment, isCancelled = false }: PaymentSummaryRowProps) {
  const card = describeCardPayment(payment);
  const title = card ? `Carte bancaire — ${card.title}` : "Règlement sur place au retrait";
  const detail = card
    ? payment.status === "CAPTURED" && payment.capturedAmount != null
      ? `${formatPrice(payment.capturedAmount)} débités au retrait.`
      : payment.status === "AUTHORIZED" && payment.authorizedAmount != null
        ? `${formatPrice(payment.authorizedAmount)} autorisés maximum. ${card.detail}`
        : card.detail
    : isCancelled && !payment.isPaid
      ? "Commande annulée : rien à régler."
      : "Espèces ou CB";
  const badge = card ? card.title : payment.isPaid ? "Réglé" : isCancelled ? "Annulée" : "À régler au retrait";
  const tone = card ? card.tone : payment.isPaid ? "success" : isCancelled ? "brown" : "info";
  const color: BadgeColor = tone === "warning" ? "brown" : tone;

  return (
    <div className="flex items-center gap-3 rounded-xl bg-catalog-chip p-3">
      <Icon name="credit-card" size={20} className="shrink-0 text-foreground-strong" decorative />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground-strong">{title}</p>
        <p className="text-xs text-muted-foreground">{detail}</p>
      </div>
      <Badge color={color}>{badge}</Badge>
    </div>
  );
}
