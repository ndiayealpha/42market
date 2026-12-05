import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import { Card } from "@/src/components/atoms/Card/Card";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { Container } from "@/src/components/layout/Container/Container";
import { closedOrderLabel, merchantPaymentLabel, type MerchantOrder } from "@/src/domain/merchant-orders";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { MerchantOrderSummaryCard } from "./MerchantOrderSummaryCard";
import { MerchantPageHeader } from "./MerchantPageHeader";

const STATUS_LABEL: Record<MerchantOrder["status"], string> = {
  "a-preparer": "À préparer",
  "en-preparation": "Préparation",
  pret: "Prêt",
  termine: "Terminé",
  refuse: "Refusée",
};

export interface MerchantOrderDetailTemplateProps {
  order: MerchantOrder;
}

export function MerchantOrderDetailTemplate({ order }: MerchantOrderDetailTemplateProps) {
  return (
    <Container className="flex flex-col gap-4 py-2 pb-24 md:max-w-2xl md:mx-auto md:pb-12">
      <MerchantPageHeader title="Détails de la commande" backHref={routes.commercant.orders} />

      <MerchantOrderSummaryCard order={order} />

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-catalog-chip p-3">
          <p className="text-xs text-muted-foreground">Statut</p>
          <p className="mt-1 flex items-center gap-1 text-sm font-bold text-foreground-strong">
            <Icon name="clock" size={16} decorative />
            {order.status === "refuse" ? closedOrderLabel(order) : STATUS_LABEL[order.status]}
          </p>
        </div>
        <div className="rounded-xl bg-catalog-chip p-3">
          <p className="text-xs text-muted-foreground">Paiement</p>
          <p className="mt-1 flex items-center gap-1 text-sm font-bold text-foreground-strong">
            <Icon name="credit-card" size={16} decorative />
            {merchantPaymentLabel(order)}
          </p>
        </div>
        {order.estimatedWeightKg != null && (
          <div className="rounded-xl bg-catalog-chip p-3">
            <p className="text-xs text-muted-foreground">Poids total estimé</p>
            <p className="mt-1 flex items-center gap-1 text-sm font-bold text-foreground-strong">
              <Icon name="package" size={16} decorative />
              {order.estimatedWeightKg} kg
            </p>
          </div>
        )}
      </div>

      {order.note && (
        <Card variant="outlined" className="flex flex-col gap-1 !bg-catalog-badge-cream">
          <p className="flex items-center gap-2 text-xs font-bold text-foreground-strong">
            <Icon name="mail" size={14} decorative />
            Note du client
          </p>
          <p className="text-sm italic text-foreground-strong">&ldquo;{order.note}&rdquo;</p>
        </Card>
      )}

      <div className="flex flex-col gap-2">
        {order.items.map((item) => (
          <Card key={item.id} variant="outlined" className="flex items-center gap-3">
            <ProductImage src={item.image.src} alt={item.image.alt} aspectRatio="1/1" sizes="56px" className="h-14 w-14 shrink-0 rounded-lg" topLeft={<span className="rounded-full bg-foreground-strong px-1.5 py-0.5 text-[10px] font-bold text-white">{item.quantity}×</span>} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-heading text-sm font-bold text-foreground-strong">{item.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {item.detail ? `${item.detail} • ` : ""}
                {item.unitLabel}
              </p>
            </div>
            <p className="shrink-0 text-sm font-bold text-foreground-strong">{formatPrice(item.quantity * item.unitPrice)}</p>
          </Card>
        ))}
      </div>

      <div className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-30 flex flex-col gap-2 px-4 md:static md:px-0">
        {order.status === "a-preparer" && (
          <>
            <ButtonLink href={routes.commercant.orderPacking(order.id)} variant="primary-lg">
              Commencer la préparation
            </ButtonLink>
            <ButtonLink href={routes.commercant.orderRefusal(order.id)} variant="soft" className="w-full justify-center">
              Signaler un problème
            </ButtonLink>
          </>
        )}
        {order.status === "en-preparation" && (
          <ButtonLink href={routes.commercant.orderPacking(order.id)} variant="primary-lg">
            Continuer l&apos;emballage
          </ButtonLink>
        )}
        {order.status === "pret" && (
          <ButtonLink href={routes.commercant.orderPickup(order.id)} variant="primary-lg">
            Scanner pour valider le retrait
          </ButtonLink>
        )}
      </div>
    </Container>
  );
}
