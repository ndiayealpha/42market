import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { computeOrderedTotal, pluralize, REFUSAL_REASONS, type MerchantOrder, type MerchantOrderItem, type RefusalReasonId } from "@/src/domain/merchant-orders";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { MerchantOrderIcon } from "./MerchantOrderIcons";
import { MerchantButton, MerchantButtonLink, MerchantPanel, OrderAvatar, OrderPill, OrderSuccessBadge } from "./MerchantOrderUi";
import { MerchantPageHeader } from "./MerchantPageHeader";

export type MerchantOrderRefusalStep = "reason" | "items" | "sent";

/** What the customer was just told — kept by the view to show "Message envoyé" after the order changed. */
export interface MerchantOrderNotice {
  kind: "items-unavailable" | "refused";
  items: MerchantOrderItem[];
  reasonId: RefusalReasonId;
}

export interface MerchantOrderRefusalTemplateProps {
  order: MerchantOrder;
  step: MerchantOrderRefusalStep;
  onStepChange: (step: MerchantOrderRefusalStep) => void;
  selectedReasonId: RefusalReasonId | null;
  onSelectReason: (id: RefusalReasonId) => void;
  /** Articles ticked "en rupture" (articles already unavailable are always included). */
  unavailableItemIds: Set<string>;
  onToggleUnavailable: (itemId: string) => void;
  /** Reason step, a reason other than missing products: refuses the order. */
  onRefuse: () => void;
  /** Items step: marks the selection unavailable — or refuses, when nothing would be left. */
  onInformCustomer: () => void;
  isSaving: boolean;
  notice: MerchantOrderNotice | null;
}

const REASON_ICONS: Record<RefusalReasonId, React.ReactNode> = {
  "produits-manquants": <Icon name="basket" size={20} decorative />,
  "rupture-stock": <Icon name="archive" size={20} decorative />,
  "boutique-fermee": <Icon name="store" size={20} decorative />,
};

function OrderSummaryPanel({ order }: { order: MerchantOrder }) {
  return (
    <MerchantPanel className="flex items-center gap-4 px-4 py-5 md:px-5">
      <OrderAvatar name={order.customerName} size={44} className="border border-(--merchant-line) bg-surface" />
      <div className="min-w-0 flex-1">
        <h2 className="truncate font-heading text-2xl font-semibold leading-7 text-(--merchant-ink)">Commande #{order.number}</h2>
        <p className="truncate text-[15px] text-foreground">
          {order.customerName} • {pluralize(order.items.length, "article")} ({formatPrice(computeOrderedTotal(order))})
        </p>
      </div>
      <OrderPill tone="neutral" className="bg-catalog-chip text-foreground">
        {order.status === "en-preparation" ? "En préparation" : order.status === "a-accepter" ? "À accepter" : "À traiter"}
      </OrderPill>
    </MerchantPanel>
  );
}

function ReasonStep({ order, onStepChange, selectedReasonId, onSelectReason, onRefuse, isSaving }: MerchantOrderRefusalTemplateProps) {
  const needsItems = selectedReasonId === "produits-manquants";
  return (
    <div className="mx-auto flex w-full max-w-[896px] flex-col gap-6 px-4 py-6 sm:px-6 xl:px-0 xl:py-8">
      <MerchantPageHeader title="Détails de la commande" backHref={routes.commercant.orderDetail(order.id)} backLabel="Retour au détail de la commande" />
      <OrderSummaryPanel order={order} />

      <div>
        <h2 className="font-heading text-[32px] font-bold leading-10 text-(--merchant-ink)">Motif du refus</h2>
        <p className="mt-1 text-[17px] text-foreground">Indiquez la raison du refus pour informer immédiatement le client avec courtoisie.</p>
      </div>

      <div role="radiogroup" aria-label="Motif du refus" className="flex flex-col gap-4">
        {REFUSAL_REASONS.map((reason) => {
          const isSelected = reason.id === selectedReasonId;
          return (
            <div
              key={reason.id}
              role="radio"
              tabIndex={isSelected || (!selectedReasonId && reason === REFUSAL_REASONS[0]) ? 0 : -1}
              aria-checked={isSelected}
              onClick={() => onSelectReason(reason.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelectReason(reason.id);
                }
              }}
              className={`flex cursor-pointer gap-4 p-5 text-left ${isSelected ? "border border-foreground-strong bg-catalog-chip" : "border border-transparent bg-surface hover:bg-auth-input-tint"}`}
            >
              <span aria-hidden className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${isSelected ? "bg-foreground-strong text-white" : "bg-catalog-chip text-foreground"}`}>
                {REASON_ICONS[reason.id]}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <p className="flex flex-wrap items-center gap-2.5 font-heading text-xl font-semibold leading-7 text-(--merchant-ink) md:text-2xl">
                  {reason.label}
                  {reason.recommended && <span className="rounded-full bg-foreground-strong px-2.5 py-0.5 font-sans text-xs font-semibold text-white">Recommandé</span>}
                </p>
                <p className="max-w-[600px] text-[15px] text-foreground">{reason.description}</p>
                {reason.requiresItemSelection && isSelected && (
                  <MerchantButton
                    tone="dark"
                    size="sm"
                    className="mt-1 w-fit"
                    onClick={(event) => {
                      event.stopPropagation();
                      onStepChange("items");
                    }}
                  >
                    Sélection d&apos;articles
                    <Icon name="chevron-right" size={14} decorative />
                  </MerchantButton>
                )}
              </div>
              <span aria-hidden className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${isSelected ? "bg-foreground-strong text-white" : "border border-(--merchant-line) bg-catalog-chip"}`}>
                {isSelected && <MerchantOrderIcon name="check" size={14} />}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-(--merchant-line) pt-6 sm:flex-row sm:justify-end">
        <MerchantButtonLink href={routes.commercant.orderDetail(order.id)} tone="outline" size="lg">
          Annuler et revenir à la commande
        </MerchantButtonLink>
        <MerchantButton
          tone="dark"
          size="lg"
          disabled={!selectedReasonId || isSaving}
          aria-busy={isSaving}
          onClick={() => (needsItems ? onStepChange("items") : onRefuse())}
        >
          {isSaving ? "Envoi…" : needsItems || !selectedReasonId ? "Continuer" : "Refuser et informer le client"}
          <Icon name="arrow-right" size={16} decorative />
        </MerchantButton>
      </div>
    </div>
  );
}

function ItemsStep({ order, onStepChange, unavailableItemIds, onToggleUnavailable, onInformCustomer, isSaving }: MerchantOrderRefusalTemplateProps) {
  const selected = order.items.filter((item) => unavailableItemIds.has(item.id));
  const newlySelected = selected.filter((item) => item.isAvailable);
  const selectedAmount = selected.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const refusesAll = selected.length === order.items.length;

  return (
    <div className="mx-auto flex w-full max-w-[896px] flex-col gap-6 px-4 py-6 sm:px-6 xl:px-0 xl:py-8">
      <MerchantPageHeader title="Détails de la commande" onBack={() => onStepChange("reason")} backLabel="Retour aux motifs" />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-semibold text-catalog-danger">Panier total : {formatPrice(computeOrderedTotal(order))}</p>
          <h2 className="font-heading text-[32px] font-bold leading-10 text-(--merchant-ink)">Produits indisponibles</h2>
          <p className="text-[15px] text-foreground">
            Commande #{order.number} • <strong className="font-semibold text-foreground-strong">{order.customerName}</strong>
          </p>
        </div>
        <div className="border border-(--merchant-line) bg-surface px-5 py-3 text-right" aria-live="polite">
          <p className="text-xs text-ink-muted">Articles marqués en rupture</p>
          <p className="font-heading text-2xl font-semibold text-(--merchant-ink)">
            {selected.length} / {order.items.length} sélectionnés ({formatPrice(selectedAmount)})
          </p>
        </div>
      </div>

      <div className="flex gap-4 border border-catalog-line-promo bg-auth-input-tint p-4">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center border border-(--merchant-line) bg-surface text-foreground">
          <Icon name="store" size={18} decorative />
        </span>
        <div>
          <p className="text-[15px] font-semibold text-foreground-strong">Ajustement bienveillant du panier</p>
          <p className="text-[15px] text-foreground">
            Sélectionnez les articles en rupture : ils ne seront ni remis ni facturés, et le client en est prévenu aussitôt. Le reste de la commande continue sa préparation.
          </p>
        </div>
      </div>

      <ul className="flex flex-col gap-3">
        {order.items.map((item) => {
          const isSelected = unavailableItemIds.has(item.id);
          const isLocked = !item.isAvailable;
          return (
            <li key={item.id}>
              <label className={`flex items-center gap-4 bg-surface py-4 pl-4 pr-4 ${isSelected ? "border-l-4 border-catalog-danger" : "border-l-4 border-transparent"} ${isLocked ? "cursor-not-allowed" : "cursor-pointer"}`}>
                <ProductImage src={item.image.src} alt={item.image.alt} aspectRatio="1/1" sizes="64px" className="h-16 w-16 shrink-0 rounded-full border border-(--merchant-line)" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-heading text-xl font-semibold text-(--merchant-ink) md:text-2xl">{item.name}</span>
                  <span className="block text-[15px] text-foreground">
                    Quantité : {item.quantity} × {item.unitLabel} • <strong className="font-semibold">{formatPrice(item.quantity * item.unitPrice)}</strong>
                  </span>
                  {isLocked && (
                    <OrderPill tone="danger" className="mt-1">
                      Déjà signalé indisponible
                    </OrderPill>
                  )}
                </span>
                <input type="checkbox" className="peer sr-only" checked={isSelected} disabled={isLocked} onChange={() => onToggleUnavailable(item.id)} aria-label={`${item.name} en rupture`} />
                <span
                  aria-hidden
                  className={`flex h-9 w-9 shrink-0 items-center justify-center peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 ${
                    isSelected ? "bg-foreground-strong text-white" : "border border-(--merchant-line) bg-catalog-chip text-foreground"
                  }`}
                >
                  {isSelected ? <MerchantOrderIcon name="check" size={16} /> : <Icon name="minus" size={16} decorative />}
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      {refusesAll && <p className="text-sm font-semibold text-catalog-danger">Tous les articles sont en rupture : la commande sera refusée et le client prévenu.</p>}

      <div className="flex flex-col-reverse gap-3 border-t border-(--merchant-line) pt-6 sm:flex-row sm:justify-end">
        <MerchantButton tone="outline" size="lg" icon={<Icon name="chevron-left" size={16} decorative />} onClick={() => onStepChange("reason")}>
          Retour aux motifs
        </MerchantButton>
        <MerchantButton tone="dark" size="lg" disabled={newlySelected.length === 0 || isSaving} aria-busy={isSaving} onClick={onInformCustomer}>
          {isSaving ? "Envoi…" : refusesAll ? "Refuser et informer le client" : "Informer le client"}
          <MerchantOrderIcon name="send" size={16} />
        </MerchantButton>
      </div>
    </div>
  );
}

function SentStep({ order, notice }: MerchantOrderRefusalTemplateProps) {
  if (!notice) return null;
  const isAdjustment = notice.kind === "items-unavailable";
  const reason = REFUSAL_REASONS.find((entry) => entry.id === notice.reasonId);
  const nextOrdersHref = `${routes.commercant.orders}?filtre=a-preparer`;

  return (
    <div className="flex w-full flex-col items-center px-4 py-10 sm:px-6 xl:px-0 xl:py-20">
      <MerchantPageHeader title={`Notification client #${order.number}`} backHref={routes.commercant.orders} backLabel="Retour aux commandes" />
      <MerchantPanel className="flex w-full max-w-[512px] flex-col items-center gap-6 px-6 py-8 text-center md:px-8">
        <OrderSuccessBadge>
          <MerchantOrderIcon name="send" size={30} />
        </OrderSuccessBadge>
        <div className="flex flex-col gap-3">
          <h2 className="font-heading text-[32px] font-bold leading-10 text-(--merchant-ink)">Message envoyé !</h2>
          <p className="text-[17px] text-foreground">
            {isAdjustment ? "Votre message concernant les produits indisponibles de la commande " : "Le refus de la commande "}
            <strong className="font-semibold text-foreground-strong">#{order.number}</strong>
            {isAdjustment ? " a été envoyé à " : ", avec son motif, a été envoyé à "}
            <strong className="font-semibold text-foreground-strong">{order.customerName}</strong>
            {order.customerName.endsWith(".") ? "" : "."}
          </p>
        </div>

        <div className="flex w-full flex-col gap-4 border border-(--merchant-line) bg-auth-input-tint p-5 text-left">
          <div className="flex items-center gap-3">
            <OrderAvatar name={order.customerName} size={44} className="border border-(--merchant-line) bg-surface" />
            <div>
              <p className="font-heading text-lg font-semibold text-foreground-strong">{order.customerName}</p>
              <p className="flex items-center gap-1 text-xs font-semibold text-catalog-success">
                <Icon name="check-circle" size={13} decorative />
                Notification app &amp; e-mail transmise
              </p>
            </div>
          </div>
          {isAdjustment ? (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">Articles retirés &amp; non facturés</p>
              {notice.items.map((item) => (
                <p key={item.id} className="flex justify-between gap-3 text-[15px]">
                  <span className="text-ink-muted line-through">Rupture de stock ({item.name})</span>
                  <span className="shrink-0 font-semibold text-catalog-danger">-{formatPrice(item.quantity * item.unitPrice)}</span>
                </p>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">Commande annulée</p>
              <p className="text-[15px] text-foreground">Motif : {reason?.label ?? "—"}</p>
              <p className="text-[13px] text-ink-muted">
                Les produits réservés sont remis en stock.{" "}
                {order.paymentMethod === "ONLINE" ? "L'autorisation sur la carte du client est annulée : rien n'est débité." : "Rien n'avait été payé : le règlement se fait au retrait."}
              </p>
            </div>
          )}
        </div>

        <div className="flex w-full flex-col gap-3">
          {isAdjustment ? (
            <>
              <MerchantButtonLink href={routes.commercant.orderPacking(order.id)} tone="dark" size="lg" icon={<Icon name="arrow-right" size={16} decorative />}>
                Reprendre la préparation
              </MerchantButtonLink>
              <MerchantButtonLink href={nextOrdersHref} tone="soft" size="lg">
                Gérer la commande suivante
              </MerchantButtonLink>
            </>
          ) : (
            <>
              <MerchantButtonLink href={nextOrdersHref} tone="dark" size="lg" icon={<Icon name="arrow-right" size={16} decorative />}>
                Gérer la commande suivante
              </MerchantButtonLink>
              <MerchantButtonLink href={routes.commercant.root} tone="soft" size="lg" icon={<MerchantOrderIcon name="grid" size={16} />}>
                Retour au tableau de bord
              </MerchantButtonLink>
            </>
          )}
        </div>
      </MerchantPanel>
    </div>
  );
}

/** Figma "Motif du refus" → "Produits indisponibles" → "Message envoyé", as three steps of one page. */
export function MerchantOrderRefusalTemplate(props: MerchantOrderRefusalTemplateProps) {
  const { order, step } = props;
  if (step === "sent") return <SentStep {...props} />;
  if (order.status !== "a-accepter" && order.status !== "a-preparer" && order.status !== "en-preparation") {
    return (
      <div className="mx-auto flex w-full max-w-[896px] flex-col gap-6 px-4 py-6 sm:px-6 xl:px-0 xl:py-8">
        <MerchantPageHeader title="Détails de la commande" backHref={routes.commercant.orderDetail(order.id)} backLabel="Retour au détail de la commande" />
        <OrderSummaryPanel order={order} />
        <MerchantPanel className="flex flex-col items-start gap-4 p-6">
          <p className="text-[15px] text-foreground">Cette commande n&apos;est plus en préparation : elle ne peut plus être refusée ni ajustée.</p>
          <MerchantButtonLink href={routes.commercant.orderDetail(order.id)} tone="dark">
            Voir la commande
          </MerchantButtonLink>
        </MerchantPanel>
      </div>
    );
  }
  return step === "items" ? <ItemsStep {...props} /> : <ReasonStep {...props} />;
}
