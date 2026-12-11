import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import {
  closedOrderLabel,
  computeOrderedTotal,
  computeOrderTotal,
  countOrderUnits,
  formatOrderDayTime,
  merchantPaymentLabel,
  pluralize,
  REFUSAL_REASONS,
  type MerchantOrder,
} from "@/src/domain/merchant-orders";
import { formatPrice, formatTime } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { MerchantOrderIcon } from "./MerchantOrderIcons";
import { MerchantButton, MerchantButtonLink, MerchantPanel, OrderPill } from "./MerchantOrderUi";
import { MerchantPageHeader } from "./MerchantPageHeader";

const STATUS_LABEL: Record<MerchantOrder["status"], string> = {
  "a-accepter": "À accepter",
  "a-preparer": "À préparer",
  "en-preparation": "En préparation",
  pret: "Prêt",
  termine: "Terminé",
  refuse: "Refusée",
};

export interface MerchantOrderDetailTemplateProps {
  order: MerchantOrder;
  now: Date;
  /** "Accepter & Préparer" / "Commencer la préparation": starts the preparation (accepting a new order on the way), then opens the packing checklist. */
  onAccept: () => void;
  isAccepting: boolean;
  /** "Accepter" a new order without starting it yet (prepared later, for its pickup slot). */
  onAcceptOnly: () => void;
  isAcceptingOnly: boolean;
}

function InfoTile({ label, icon, children }: { label: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-w-[134px] flex-col gap-1.5 border border-(--merchant-line) bg-auth-input-tint px-4 py-3">
      <p className="text-xs text-ink-muted">{label}</p>
      <p className="flex items-center gap-1.5 text-[15px] font-semibold text-foreground-strong">
        {icon}
        {children}
      </p>
    </div>
  );
}

/** One line of the order (Figma "Articles" grid): quantity badge, photo, name, quantity × unit price. */
function ItemCard({ item }: { item: MerchantOrder["items"][number] }) {
  return (
    <li className={`flex items-center gap-4 bg-surface px-5 py-5 ${item.isAvailable ? "" : "opacity-70"}`}>
      <ProductImage
        src={item.image.src}
        alt={item.image.alt}
        aspectRatio="1/1"
        sizes="56px"
        className="h-14 w-14 shrink-0"
        topLeft={<span className="rounded-md bg-foreground-strong px-1.5 py-0.5 text-[11px] font-bold text-white">{item.quantity}x</span>}
      />
      <div className="min-w-0 flex-1">
        <p className={`truncate font-heading text-lg font-semibold leading-6 text-foreground-strong ${item.isAvailable ? "" : "line-through"}`}>{item.name}</p>
        <p className="truncate text-xs text-ink-muted">
          Quantité : {item.quantity} × {item.unitLabel} • {formatPrice(item.unitPrice)}
        </p>
      </div>
      {!item.isAvailable && <OrderPill tone="danger">Indisponible</OrderPill>}
      {item.isAvailable && item.isPacked && <OrderPill tone="ready">Emballé</OrderPill>}
    </li>
  );
}

export function MerchantOrderDetailTemplate({ order, now, onAccept, isAccepting, onAcceptOnly, isAcceptingOnly }: MerchantOrderDetailTemplateProps) {
  const isOpen = order.status === "a-accepter" || order.status === "a-preparer" || order.status === "en-preparation";
  const isBusy = isAccepting || isAcceptingOnly;
  const refusal = order.refusalReasonId ? REFUSAL_REASONS.find((reason) => reason.id === order.refusalReasonId) : undefined;
  const total = order.status === "refuse" ? computeOrderedTotal(order) : computeOrderTotal(order);

  return (
    <div className="mx-auto flex w-full max-w-[896px] flex-col gap-6 px-4 py-6 sm:px-6 xl:px-0 xl:py-8">
      <MerchantPageHeader title="Détails de la commande" backHref={routes.commercant.orders} backLabel="Retour aux commandes" />

      <MerchantPanel className="flex flex-col gap-6 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-heading text-[32px] font-bold leading-10 text-(--merchant-ink)">#{order.number}</h2>
            <p className="text-[17px] text-ink-muted">
              {order.customerName} • Click &amp; Collect {formatTime(order.pickupAtIso)}
            </p>
          </div>
          <div className="flex flex-wrap gap-4">
            <InfoTile label="Statut" icon={<Icon name="clock" size={16} decorative />}>
              {order.status === "refuse" ? closedOrderLabel(order) : STATUS_LABEL[order.status]}
            </InfoTile>
            <InfoTile label="Paiement" icon={<Icon name="credit-card" size={16} decorative />}>
              {merchantPaymentLabel(order)}
            </InfoTile>
            <InfoTile label={order.status === "refuse" ? "Montant commandé" : "Total"} icon={<Icon name="basket" size={16} decorative />}>
              <span className={order.status === "refuse" ? "line-through" : ""}>{formatPrice(total)}</span>
            </InfoTile>
          </div>
        </div>

        {order.status === "a-accepter" && (
          <p role="status" className="flex items-start gap-2 bg-catalog-danger/10 px-4 py-3 text-sm font-semibold text-catalog-danger">
            <MerchantOrderIcon name="warning" size={16} className="mt-0.5 shrink-0" />
            <span>
              Nouvelle commande à accepter
              {order.acceptanceDeadlineIso ? ` avant ${formatOrderDayTime(order.acceptanceDeadlineIso, now).toLowerCase()}` : ""}. Sans réponse, elle sera annulée
              automatiquement et le client prévenu.
            </span>
          </p>
        )}

        {order.status === "termine" && order.closedAtIso && (
          <p className="flex items-center gap-2 text-sm text-catalog-success">
            <Icon name="check-circle" size={16} decorative />
            Remise {formatOrderDayTime(order.closedAtIso, now).toLowerCase()}
            {order.handedOverBy ? ` par ${order.handedOverBy}` : ""}
          </p>
        )}
        {order.status === "refuse" && (
          <p className="flex items-center gap-2 text-sm text-catalog-danger">
            <MerchantOrderIcon name="warning" size={16} />
            {closedOrderLabel(order)}
            {order.closedAtIso ? ` ${formatOrderDayTime(order.closedAtIso, now).toLowerCase()}` : ""}
            {refusal ? ` — ${refusal.label}` : ""}
          </p>
        )}

        {order.note && (
          <div className="flex gap-3 bg-auth-input-tint px-4 py-4">
            <Icon name="mail" size={16} decorative className="mt-0.5 shrink-0 text-foreground" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">Note du client</p>
              <p className="mt-1 text-base italic text-foreground-strong">&ldquo;{order.note}&rdquo;</p>
            </div>
          </div>
        )}
      </MerchantPanel>

      <section aria-labelledby="order-items-title" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="order-items-title" className="font-heading text-2xl font-semibold text-(--merchant-ink)">
            Articles ({order.items.length})
          </h2>
          <p className="text-[15px] text-ink-muted">
            {pluralize(order.items.length, "article")}, {pluralize(countOrderUnits(order), "unité")}
          </p>
        </div>
        <ul className="grid gap-4 md:grid-cols-2">
          {order.items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </ul>
      </section>

      {(isOpen || order.status === "pret" || order.status === "termine") && (
        <div className="flex flex-col-reverse gap-3 border-t border-(--merchant-line) pt-4 sm:flex-row sm:justify-end">
          {isOpen && (
            <MerchantButtonLink href={routes.commercant.orderRefusal(order.id)} tone="outline" size="lg" icon={<MerchantOrderIcon name="warning" size={18} className="text-catalog-danger" />}>
              Refuser et signaler une rupture
            </MerchantButtonLink>
          )}
          {order.status === "a-accepter" && (
            <MerchantButton tone="outline" size="lg" icon={<Icon name="check-circle" size={16} decorative />} onClick={onAcceptOnly} disabled={isBusy} aria-busy={isAcceptingOnly}>
              {isAcceptingOnly ? "Acceptation…" : "Accepter"}
            </MerchantButton>
          )}
          {(order.status === "a-accepter" || order.status === "a-preparer") && (
            <MerchantButton tone="dark" size="lg" icon={<MerchantOrderIcon name="check-double" size={18} />} onClick={onAccept} disabled={isBusy} aria-busy={isAccepting}>
              {isAccepting ? "Ouverture…" : order.status === "a-accepter" ? "Accepter & Préparer" : "Commencer la préparation"}
            </MerchantButton>
          )}
          {order.status === "en-preparation" && (
            <MerchantButtonLink href={routes.commercant.orderPacking(order.id)} tone="dark" size="lg" icon={<Icon name="play" size={14} decorative />}>
              Continuer la préparation
            </MerchantButtonLink>
          )}
          {order.status === "pret" && (
            <MerchantButtonLink href={routes.commercant.orderPickup(order.id)} tone="dark" size="lg" icon={<MerchantOrderIcon name="handover" size={18} />}>
              Valider la remise
            </MerchantButtonLink>
          )}
          {order.status === "termine" && (
            <MerchantButtonLink href={routes.commercant.orderReceipt(order.id)} tone="outline" size="lg" icon={<MerchantOrderIcon name="receipt" size={16} />}>
              Voir le reçu
            </MerchantButtonLink>
          )}
        </div>
      )}
    </div>
  );
}
