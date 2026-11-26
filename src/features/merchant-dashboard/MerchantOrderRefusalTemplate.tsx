import { Button } from "@/src/components/atoms/Button/Button";
import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import { Card } from "@/src/components/atoms/Card/Card";
import { Checkbox } from "@/src/components/atoms/Checkbox/Checkbox";
import { Chip } from "@/src/components/atoms/Chip/Chip";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { Container } from "@/src/components/layout/Container/Container";
import { REFUSAL_REASONS, type MerchantOrder, type RefusalReasonId } from "@/src/domain/merchant-orders";
import { routes } from "@/src/lib/routing/routes";

import { MerchantOrderSummaryCard } from "./MerchantOrderSummaryCard";
import { MerchantPageHeader } from "./MerchantPageHeader";

export type MerchantOrderRefusalStep = "items" | "reason" | "confirmed";

export interface MerchantOrderRefusalTemplateProps {
  order: MerchantOrder;
  step: MerchantOrderRefusalStep;
  unavailableItemIds: Set<string>;
  onToggleUnavailable: (itemId: string, isUnavailable: boolean) => void;
  onContinueToReason: () => void;
  selectedReasonId: RefusalReasonId | null;
  onSelectReason: (id: RefusalReasonId) => void;
  onJumpToItems: () => void;
  onConfirmRefusal: () => void;
  isSaving: boolean;
}

export function MerchantOrderRefusalTemplate({
  order,
  step,
  unavailableItemIds,
  onToggleUnavailable,
  onContinueToReason,
  selectedReasonId,
  onSelectReason,
  onJumpToItems,
  onConfirmRefusal,
  isSaving,
}: MerchantOrderRefusalTemplateProps) {
  if (step === "confirmed") {
    return (
      <Container className="flex flex-col gap-4 py-2 pb-24 md:max-w-2xl md:mx-auto md:pb-12">
        <MerchantPageHeader title="Détails de la commande" backHref={null} />

        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-foreground-strong text-white">
            <Icon name="arrow-right" size={24} decorative />
          </span>
          <h2 className="font-heading text-xl font-extrabold text-foreground-strong">Refus confirmé</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            Le refus de la commande #{order.number} est confirmé dans ce prototype. Aucun message ni remboursement réel n&apos;a été déclenché.
          </p>
        </div>

        <Card variant="outlined" className="flex flex-col gap-2">
          <p className="text-xs font-bold text-foreground-strong">Étape suivante</p>
          <p className="flex items-center gap-2 text-sm text-foreground-strong">
            <Icon name="archive" size={16} decorative />
            Revenir à la liste des commandes
          </p>
          <p className="flex items-center gap-2 text-sm text-foreground-strong">
            <Icon name="archive" size={16} decorative />
            Traiter la prochaine commande
          </p>
        </Card>

        <div className="flex flex-col gap-2">
          <ButtonLink href={routes.commercant.root} variant="primary-lg">
            Retour au tableau de bord
          </ButtonLink>
          <ButtonLink href={routes.commercant.orders} variant="soft" className="w-full justify-center">
            Gérer la commande suivante
          </ButtonLink>
        </div>
      </Container>
    );
  }

  if (step === "reason") {
    return (
      <Container className="flex flex-col gap-4 py-2 pb-24 md:max-w-2xl md:mx-auto md:pb-12">
        <MerchantPageHeader title="Détails de la commande" backHref={routes.commercant.orderDetail(order.id)} />
        <MerchantOrderSummaryCard order={order} />

        <div>
          <h2 className="font-heading text-lg font-extrabold text-foreground-strong">Motif du refus</h2>
          <p className="text-sm text-muted-foreground">Indiquez la raison du refus pour informer immédiatement le client avec courtoisie.</p>
        </div>

        <div role="radiogroup" aria-label="Motif du refus" className="flex flex-col gap-3">
          {REFUSAL_REASONS.map((reason) => {
            const isSelected = reason.id === selectedReasonId;
            return (
              <div
                key={reason.id}
                role="radio"
                tabIndex={0}
                aria-checked={isSelected}
                onClick={() => onSelectReason(reason.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelectReason(reason.id);
                  }
                }}
                className={`flex cursor-pointer flex-col gap-2 rounded-xl border p-4 text-left ${isSelected ? "border-foreground-strong bg-catalog-badge-cream" : "border-border bg-surface"}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-foreground-strong">{reason.label}</p>
                  {reason.recommended && (
                    <Chip tone="dark" size="xs">
                      Recommandé
                    </Chip>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">{reason.description}</p>
                {reason.requiresItemSelection && (
                  <span
                    role="link"
                    tabIndex={0}
                    onClick={(event) => {
                      event.stopPropagation();
                      onJumpToItems();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.stopPropagation();
                        onJumpToItems();
                      }
                    }}
                    className="text-xs font-semibold text-foreground-strong underline"
                  >
                    Sélection d&apos;articles ›
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-30 px-4 md:static md:px-0">
          <Button variant="primary-lg" onClick={onConfirmRefusal} disabled={!selectedReasonId || isSaving}>
            {isSaving ? "Envoi…" : "Informer le client"}
          </Button>
        </div>
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-4 py-2 pb-24 md:max-w-2xl md:mx-auto md:pb-12">
      <MerchantPageHeader title="Détails de la commande" backHref={routes.commercant.orderDetail(order.id)} />
      <MerchantOrderSummaryCard order={order} />

      <Card variant="outlined" className="flex items-center gap-3 !bg-catalog-badge-cream">
        <Icon name="store" size={20} decorative />
        <div>
          <p className="text-sm font-bold text-foreground-strong">Ajustement bienveillant du panier</p>
          <p className="text-xs text-muted-foreground">Sélectionnez les articles indisponibles, puis vérifiez le motif avant de confirmer le refus.</p>
        </div>
      </Card>

      <p className="text-sm font-bold text-foreground-strong">Produits indisponibles</p>

      <div className="flex flex-col gap-2">
        {order.items.map((item) => (
          <label key={item.id} className="flex items-center gap-3 rounded-xl border border-catalog-line bg-surface p-3">
            <ProductImage src={item.image.src} alt={item.image.alt} aspectRatio="1/1" sizes="48px" className="h-12 w-12 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-heading text-sm font-bold text-foreground-strong">{item.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {item.quantity} {item.unitLabel}
                {item.detail ? ` • ${item.detail}` : ""}
              </p>
            </div>
            <Checkbox checked={unavailableItemIds.has(item.id)} onChange={(event) => onToggleUnavailable(item.id, event.target.checked)} />
          </label>
        ))}
      </div>

      <div className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-30 px-4 md:static md:px-0">
        <Button variant="primary-lg" onClick={onContinueToReason}>
          Vérifier le signalement
        </Button>
      </div>
    </Container>
  );
}
