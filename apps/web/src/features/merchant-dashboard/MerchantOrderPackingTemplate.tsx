import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { Checkbox } from "@/src/components/atoms/Checkbox/Checkbox";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { Container } from "@/src/components/layout/Container/Container";
import type { MerchantOrder } from "@/src/domain/merchant-orders";
import { routes } from "@/src/lib/routing/routes";

import { MerchantOrderSummaryCard } from "./MerchantOrderSummaryCard";
import { MerchantPageHeader } from "./MerchantPageHeader";

export type MerchantOrderPackingStep = "pack" | "confirm";

export interface MerchantOrderPackingTemplateProps {
  order: MerchantOrder;
  step: MerchantOrderPackingStep;
  onToggleItem: (itemId: string, isPacked: boolean) => void;
  /** Every available article is packed (articles marked missing are not handed over). */
  allPacked: boolean;
  onContinue: () => void;
  onBackToPacking: () => void;
  onConfirmReady: () => void;
  isSaving: boolean;
}

export function MerchantOrderPackingTemplate({ order, step, onToggleItem, allPacked, onContinue, onBackToPacking, onConfirmReady, isSaving }: MerchantOrderPackingTemplateProps) {
  if (step === "confirm") {
    const packed = order.items.filter((item) => item.isAvailable);
    const missing = order.items.filter((item) => !item.isAvailable);

    return (
      <Container className="flex flex-col gap-4 py-2 pb-24 md:max-w-2xl md:mx-auto md:pb-12">
        <MerchantPageHeader title="Commande emballée" backHref={null} />
        <MerchantOrderSummaryCard order={order} />

        <Card variant="outlined" className="flex flex-col gap-2">
          <p className="flex items-center gap-2 text-sm font-bold text-foreground-strong">
            <Icon name="check-circle" size={18} className="text-success" decorative />
            {packed.length} article{packed.length > 1 ? "s" : ""} emballé{packed.length > 1 ? "s" : ""}
          </p>
          {missing.length > 0 && (
            <p className="text-sm text-muted-foreground">
              Manquant{missing.length > 1 ? "s" : ""}, non facturé{missing.length > 1 ? "s" : ""} au client : {missing.map((item) => item.name).join(", ")}
            </p>
          )}
          <p className="text-xs text-muted-foreground">En confirmant, le client est prévenu que sa commande l&apos;attend.</p>
        </Card>

        <div className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-30 flex flex-col gap-2 px-4 md:static md:px-0">
          <Button variant="primary-lg" onClick={onConfirmReady} disabled={isSaving}>
            {isSaving ? "Confirmation…" : "Confirmer la commande prête"}
          </Button>
          <Button variant="soft" onClick={onBackToPacking} disabled={isSaving}>
            Revenir à l&apos;emballage
          </Button>
        </div>
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-4 py-2 pb-24 md:max-w-2xl md:mx-auto md:pb-12">
      <MerchantPageHeader title="Détails de la commande" backHref={routes.commercant.orderDetail(order.id)} />
      <MerchantOrderSummaryCard order={order} />

      <p className="text-sm font-bold text-foreground-strong">À emballer</p>

      <div className="flex flex-col gap-2">
        {order.items.map((item) => (
          <label key={item.id} className="flex items-center gap-3 rounded-xl border border-catalog-line bg-surface p-3">
            <ProductImage src={item.image.src} alt={item.image.alt} aspectRatio="1/1" sizes="48px" className="h-12 w-12 shrink-0 rounded-lg" topLeft={<span className="rounded-full bg-foreground-strong px-1.5 py-0.5 text-[10px] font-bold text-white">{item.quantity}×</span>} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-heading text-sm font-bold text-foreground-strong">{item.name}</p>
              <p className="truncate text-xs text-muted-foreground">{item.unitLabel}</p>
            </div>
            <Checkbox checked={item.isPacked} onChange={(event) => onToggleItem(item.id, event.target.checked)} />
          </label>
        ))}
      </div>

      <div className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-30 px-4 md:static md:px-0">
        <Button variant="primary-lg" onClick={onContinue} disabled={!allPacked}>
          Terminer l&apos;emballage
        </Button>
      </div>
    </Container>
  );
}
