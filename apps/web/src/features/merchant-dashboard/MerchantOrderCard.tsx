import Link from "next/link";

import { Avatar } from "@/src/components/atoms/Avatar/Avatar";
import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import { Card } from "@/src/components/atoms/Card/Card";
import { Chip, type ChipTone } from "@/src/components/atoms/Chip/Chip";
import { ProgressBar } from "@/src/components/atoms/ProgressBar/ProgressBar";
import { closedOrderLabel, computePackingProgress, type MerchantOrder } from "@/src/domain/merchant-orders";
import { formatRelativeTime, formatTime } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

export interface MerchantOrderCardProps {
  order: MerchantOrder;
  now: Date;
}

const STATUS_CHIP: Record<MerchantOrder["status"], { label: string; tone: ChipTone }> = {
  "a-preparer": { label: "À préparer", tone: "cream" },
  "en-preparation": { label: "En préparation", tone: "gold" },
  pret: { label: "Prêt", tone: "success" },
  termine: { label: "Terminé", tone: "dark" },
  refuse: { label: "Refusée", tone: "danger" },
};

/** One order row, reused across every "Commandes" filter tab — the stretched-link card pattern (`StockProductCard`) with the footer action raised above it, so tapping the card opens the detail page while the action button still does its own thing. */
export function MerchantOrderCard({ order, now }: MerchantOrderCardProps) {
  const statusChip = order.status === "refuse" ? { ...STATUS_CHIP.refuse, label: closedOrderLabel(order) } : STATUS_CHIP[order.status];
  const progress = computePackingProgress(order);

  return (
    <Card variant="elevated" className={`relative flex flex-col gap-3 ${order.isUrgent ? "border-l-4 border-catalog-danger" : ""}`}>
      <div className="flex items-start gap-3">
        <Avatar name={order.customerName} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <Link href={routes.commercant.orderDetail(order.id)} className="truncate font-heading text-sm font-bold text-foreground-strong after:absolute after:inset-0">
              {order.customerName}
            </Link>
            {order.isUrgent && (
              <Chip tone="danger" size="xs">
                Urgent
              </Chip>
            )}
          </div>
          <p className="truncate text-xs text-muted-foreground">
            #CMD-{order.number} · {order.items.length} {order.items.length === 1 ? "article" : "articles"}
          </p>
          <p className="text-xs text-muted-foreground">
            {formatRelativeTime(order.receivedAtIso, now)} · Retrait {formatTime(order.pickupAtIso)}
          </p>
        </div>
        <Chip tone={statusChip.tone} size="sm">
          {statusChip.label}
        </Chip>
      </div>

      {order.status === "en-preparation" && (
        <div className="flex flex-col gap-1">
          <ProgressBar value={progress.percent} tone="success" aria-label={`Progression emballage de la commande ${order.number}`} aria-valuetext={`${progress.packed} sur ${progress.total}`} />
          <p className="text-xs text-muted-foreground">
            Progression emballage {progress.packed}/{progress.total}
          </p>
        </div>
      )}

      <div className="relative z-10">
        {order.status === "a-preparer" && (
          <ButtonLink href={routes.commercant.orderDetail(order.id)} variant="primary-md" className="w-full justify-center">
            Préparer la commande
          </ButtonLink>
        )}
        {order.status === "en-preparation" && (
          <ButtonLink href={routes.commercant.orderPacking(order.id)} variant="primary-md" className="w-full justify-center">
            Continuer
          </ButtonLink>
        )}
        {order.status === "pret" && (
          <ButtonLink href={routes.commercant.orderPickup(order.id)} variant="primary-md" className="w-full justify-center">
            Valider Remise
          </ButtonLink>
        )}
        {(order.status === "termine" || order.status === "refuse") && (
          <ButtonLink href={routes.commercant.orderDetail(order.id)} variant="soft" className="w-full justify-center">
            Détails
          </ButtonLink>
        )}
      </div>
    </Card>
  );
}
