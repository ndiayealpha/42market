import { Avatar } from "@/src/components/atoms/Avatar/Avatar";
import { Card } from "@/src/components/atoms/Card/Card";
import { Chip, type ChipTone } from "@/src/components/atoms/Chip/Chip";
import { closedOrderLabel, type MerchantOrder, type OrderStatus } from "@/src/domain/merchant-orders";

const STATUS_CHIP: Record<OrderStatus, { label: string; tone: ChipTone }> = {
  "a-preparer": { label: "À traiter", tone: "cream" },
  "en-preparation": { label: "En préparation", tone: "gold" },
  pret: { label: "Prêt", tone: "success" },
  termine: { label: "Terminé", tone: "dark" },
  refuse: { label: "Refusée", tone: "danger" },
};

export interface MerchantOrderSummaryCardProps {
  order: MerchantOrder;
  className?: string;
}

/** The avatar/name/order-number/status row reused at the top of the order detail, refusal wizard and packing wizard screens. */
export function MerchantOrderSummaryCard({ order, className = "" }: MerchantOrderSummaryCardProps) {
  const statusChip = order.status === "refuse" ? { ...STATUS_CHIP.refuse, label: closedOrderLabel(order) } : STATUS_CHIP[order.status];

  return (
    <Card variant="outlined" className={`flex items-center gap-3 ${className}`}>
      <Avatar name={order.customerName} size={40} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-heading text-sm font-bold text-foreground-strong">{order.customerName}</p>
        <p className="truncate text-xs text-muted-foreground">
          Commande #CMD-{order.number} · {order.items.length} {order.items.length === 1 ? "ligne de produit" : "lignes de produits"}
        </p>
      </div>
      <Chip tone={statusChip.tone} size="sm">
        {statusChip.label}
      </Chip>
    </Card>
  );
}
