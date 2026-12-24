import { Badge } from "@/src/components/atoms/Badge/Badge";
import { Card } from "@/src/components/atoms/Card/Card";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { InfoTile } from "@/src/components/molecules/InfoTile/InfoTile";
import { PickupQrPanel } from "@/src/components/molecules/PickupQrPanel/PickupQrPanel";
import type { FullOrder } from "@/src/domain/orders";
import { formatPickupWindow } from "@/src/lib/format";

export interface PickupPassCardProps {
  order: FullOrder;
  now: Date;
}

const STATUS_MESSAGE: Partial<Record<FullOrder["status"], string>> = {
  COMPLETED: "Cette commande a déjà été retirée — le QR code et le PIN ne sont plus valables.",
  CANCELLED: "Cette commande a été annulée — aucun retrait n'est possible.",
  AWAITING_PAYMENT: "Votre QR code et votre PIN apparaîtront ici une fois le paiement par carte confirmé.",
};

/** The pass's badge once it can't be used (or not yet): never "Créneau réservé" on a cancelled order. */
const TERMINAL_BADGE: Record<FullOrder["status"], { label: string; color: "danger" | "info" | "brown" }> = {
  PREPARING: { label: "En préparation", color: "info" },
  READY: { label: "Prête", color: "info" },
  COMPLETED: { label: "Retirée", color: "brown" },
  CANCELLED: { label: "Annulée", color: "danger" },
  AWAITING_PAYMENT: { label: "Paiement en attente", color: "info" },
};

/** S2 — the Click & Collect pass: reassurance tiles on the left, the live QR/PIN (or a status message once terminal) on the right. QR/PIN only shown while PREPARING/READY (rule: jamais un QR obsolète). */
export function PickupPassCard({ order, now }: PickupPassCardProps) {
  const showPass = order.status === "PREPARING" || order.status === "READY";

  return (
    <Card variant="elevated">
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-catalog-chip px-3 py-1 text-xs font-bold text-foreground-strong">
              <Icon name="qr-code" size={14} decorative />
              Pass Click &amp; Collect
            </span>
            {showPass ? <Badge color="success">✓ Créneau réservé</Badge> : <Badge color={TERMINAL_BADGE[order.status].color}>{TERMINAL_BADGE[order.status].label}</Badge>}
          </div>
          <div>
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Créneau de mise à disposition</p>
            <h2 className="text-lg font-extrabold text-foreground-strong">
              {formatPickupWindow(now, order.pickupWindow.startIso, order.pickupWindow.endIso)}
            </h2>
            {showPass && <p className="mt-1 text-sm text-muted-foreground">Présentez votre QR code ou votre PIN en caisse pour récupérer votre commande.</p>}
          </div>
          {/* Payment promises only while the order can still be collected: nothing is due on a cancelled one. */}
          {order.status !== "CANCELLED" && (
            <div className="grid gap-2 sm:grid-cols-2">
              {order.payment.method === "online" ? (
                <InfoTile icon="shield" title="Carte autorisée" subtitle="Débitée au retrait du montant réel" layout="tile" />
              ) : (
                <InfoTile icon="shield" title="Paiement au retrait" subtitle="Rien n'est débité en ligne" layout="tile" />
              )}
              <InfoTile icon="zap" title="Retrait gratuit" subtitle="Aucun frais de service" layout="tile" />
            </div>
          )}
        </div>
        <div className="flex items-center justify-center">
          {showPass ? (
            <PickupQrPanel orderReference={order.reference} qrToken={order.qrToken} pin={order.pin} />
          ) : (
            <p className="rounded-xl bg-catalog-chip p-5 text-center text-sm text-muted-foreground">{STATUS_MESSAGE[order.status]}</p>
          )}
        </div>
      </div>
    </Card>
  );
}
