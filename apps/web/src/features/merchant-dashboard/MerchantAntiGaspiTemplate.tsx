"use client";

import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { Container } from "@/src/components/layout/Container/Container";
import {
  applyDiscountPercent,
  getAntiGaspiDiscountPercents,
  type AntiGaspiDeadlineOption,
  type MerchantStockItem,
} from "@/src/domain/merchant-stock";
import { formatPrice } from "@/src/lib/format";

import { MerchantPageHeader } from "./MerchantPageHeader";

export interface MerchantAntiGaspiTemplateProps {
  item: MerchantStockItem;
  deadlineOptions: AntiGaspiDeadlineOption[];
  selectedDeadlineId: string;
  onSelectDeadline: (id: string) => void;
  selectedDiscountPercent: number;
  onSelectDiscount: (percent: number) => void;
  onConfirm: () => void;
  isSaving: boolean;
}

const RECOMMENDED_DISCOUNT = 50;

export function MerchantAntiGaspiTemplate({
  item,
  deadlineOptions,
  selectedDeadlineId,
  onSelectDeadline,
  selectedDiscountPercent,
  onSelectDiscount,
  onConfirm,
  isSaving,
}: MerchantAntiGaspiTemplateProps) {
  const flashPrice = applyDiscountPercent(item.compareAtPrice ?? item.price, selectedDiscountPercent);

  return (
    <Container className="flex flex-col gap-4 py-2 pb-24 md:max-w-2xl md:mx-auto md:pb-12">
      <MerchantPageHeader title="Alerte dates courtes" />

      <Card variant="elevated" className="!bg-catalog-badge-cream">
        <p className="flex items-center gap-2 text-sm font-bold text-foreground-strong">
          <Icon name="leaf" size={16} decorative />
          Programme Anti-Gaspi solidaire
        </p>
      </Card>

      <Card variant="outlined" className="flex gap-3">
        <ProductImage src={item.image.src} alt={item.image.alt} aspectRatio="1/1" sizes="64px" className="h-16 w-16 shrink-0 rounded-lg" />
        <div className="min-w-0">
          <p className="truncate font-heading text-base font-bold text-foreground-strong">{item.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            Réf #{item.sku ?? item.id.slice(0, 8).toUpperCase()} {item.origin ? `• ${item.origin}` : ""}
          </p>
          <p className="mt-1 text-sm font-bold text-foreground-strong">
            {formatPrice(item.compareAtPrice ?? item.price)} {item.packagingLabel}
          </p>
        </div>
      </Card>

      <Card variant="elevated" className="flex items-center gap-2 !bg-catalog-badge-cream text-sm font-semibold text-foreground-strong">
        <Icon name="close" size={16} className="shrink-0" decorative />
        Date de durabilité minimale proche : maturation optimale aujourd&apos;hui
      </Card>

      <section>
        <p className="mb-2 flex items-center gap-2 text-sm font-bold text-foreground-strong">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-foreground-strong text-xs text-white">1</span>
          Échéance
        </p>
        <div className="grid grid-cols-2 gap-2">
          {deadlineOptions.map((option) => {
            const isSelected = option.id === selectedDeadlineId;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onSelectDeadline(option.id)}
                aria-pressed={isSelected}
                className={`flex flex-col gap-1 rounded-xl border p-3 text-left ${
                  isSelected ? "border-foreground-strong bg-foreground-strong text-white" : "border-border bg-surface text-foreground-strong"
                }`}
              >
                <span className="text-sm font-bold">{option.label}</span>
                <span className={`text-xs ${isSelected ? "text-white/80" : "text-muted-foreground"}`}>{option.recommended ? "Conseillé" : new Date(option.dateIso).toLocaleDateString("fr-FR", { weekday: "long", day: "2-digit", month: "long" })}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <p className="mb-2 flex items-center gap-2 text-sm font-bold text-foreground-strong">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-foreground-strong text-xs text-white">2</span>
          Remise express
        </p>
        <div className="grid grid-cols-4 gap-2">
          {getAntiGaspiDiscountPercents().map((percent) => {
            const isSelected = percent === selectedDiscountPercent;
            const price = applyDiscountPercent(item.compareAtPrice ?? item.price, percent);
            return (
              <button
                key={percent}
                type="button"
                onClick={() => onSelectDiscount(percent)}
                aria-pressed={isSelected}
                className={`flex flex-col items-center gap-0.5 rounded-xl border p-2 text-center ${
                  isSelected ? "border-foreground-strong bg-foreground-strong text-white" : "border-border bg-surface text-foreground-strong"
                }`}
              >
                <span className="text-sm font-bold">
                  -{percent}%{percent === RECOMMENDED_DISCOUNT && " ★"}
                </span>
                <span className={`text-[11px] ${isSelected ? "text-white/80" : "text-muted-foreground"}`}>{formatPrice(price)}</span>
              </button>
            );
          })}
        </div>
      </section>

      <Card variant="elevated" className="flex items-center justify-between">
        <span className="text-sm font-semibold text-foreground-strong">Prix flash :</span>
        <span className="text-xl font-extrabold text-foreground-strong">{formatPrice(flashPrice)}</span>
      </Card>

      <div className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-30 px-4 md:static md:px-0">
        <Button variant="primary-lg" onClick={onConfirm} disabled={isSaving}>
          {isSaving ? "Application…" : "Appliquer la remise express"}
        </Button>
      </div>
    </Container>
  );
}
