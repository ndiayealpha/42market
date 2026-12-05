"use client";

import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { Checkbox } from "@/src/components/atoms/Checkbox/Checkbox";
import { Chip } from "@/src/components/atoms/Chip/Chip";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { Input } from "@/src/components/atoms/Input/Input";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { PhotoPickButton } from "@/src/components/molecules/PhotoPickButton/PhotoPickButton";
import { Switch } from "@/src/components/atoms/Switch/Switch";
import { Container } from "@/src/components/layout/Container/Container";
import { getQuickDiscountPercents, type MerchantStockItem } from "@/src/domain/merchant-stock";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { MerchantPageHeader } from "./MerchantPageHeader";

export interface MerchantProductSheetDraft {
  isActive: boolean;
  price: number;
  compareAtPrice?: number;
  discountPercent?: number;
  isPromo: boolean;
  allocatedQuantity?: number;
}

export interface MerchantProductSheetTemplateProps {
  item: MerchantStockItem;
  draft: MerchantProductSheetDraft;
  onDraftChange: (patch: Partial<MerchantProductSheetDraft>) => void;
  onQuickDiscount: (percent: number) => void;
  onSave: () => void;
  /** Picked photo file — uploaded and saved right away by the view. */
  onChangePhoto?: (file: File) => void;
  isUploadingPhoto?: boolean;
  isSaving: boolean;
}

export function MerchantProductSheetTemplate({ item, draft, onDraftChange, onQuickDiscount, onSave, isSaving, onChangePhoto, isUploadingPhoto = false }: MerchantProductSheetTemplateProps) {
  const compareAtPrice = draft.compareAtPrice ?? draft.price;
  const gain = Math.max(0, compareAtPrice - draft.price);

  return (
    <Container className="flex flex-col gap-4 py-2 pb-24 md:max-w-2xl md:mx-auto md:pb-12">
      <MerchantPageHeader title="Fiche produits" backHref={routes.commercant.stocks} />

      <Card variant="outlined" className="flex gap-3">
        <div className="flex shrink-0 flex-col items-center gap-1">
          <ProductImage src={item.image.src} alt={item.image.alt} aspectRatio="1/1" sizes="64px" className="h-16 w-16 rounded-lg" />
          {onChangePhoto && (
            <PhotoPickButton onPick={onChangePhoto} disabled={isUploadingPhoto} className="text-xs font-semibold text-foreground-strong underline underline-offset-2">
              {isUploadingPhoto ? "Envoi…" : "Changer"}
            </PhotoPickButton>
          )}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap gap-1.5">
            {item.origin && (
              <Chip tone="cream" size="xs">
                {item.origin.replace("Origine ", "Origine ")}
              </Chip>
            )}
            {item.detail?.includes("Calibre") && (
              <Chip tone="cream" size="xs">
                {item.detail}
              </Chip>
            )}
          </div>
          <p className="mt-1 truncate font-heading text-base font-bold text-foreground-strong">{item.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {item.category}
            {item.detail && !item.detail.includes("Calibre") ? ` • ${item.detail}` : ""}
          </p>
        </div>
      </Card>

      <Card variant="outlined" className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-3 text-sm font-semibold text-foreground-strong">
          <Icon name="store" size={20} decorative />
          <span>
            Produit actif en rayon
            <span className="block text-xs font-normal text-muted-foreground">Visible et commandable</span>
          </span>
        </p>
        <Switch checked={draft.isActive} onChange={(checked) => onDraftChange({ isActive: checked })} aria-label="Rendre le produit actif en rayon" />
      </Card>

      <Card variant="elevated" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-sm font-bold text-foreground-strong">
            <Icon name="tag" size={18} decorative />
            Prix & Promotion
          </p>
          {draft.isPromo && (
            <Chip tone="gold" size="sm">
              Offre vedette
            </Chip>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-catalog-chip p-3">
            <p className="text-xs text-muted-foreground">Prix habituel (€)</p>
            <div className="mt-1 flex items-baseline gap-1">
              <Input
                type="number"
                step="0.05"
                min={0}
                variant="plain"
                className="!p-0"
                inputClassName="text-xl font-bold text-foreground-strong"
                value={draft.compareAtPrice ?? draft.price}
                onChange={(event) => onDraftChange({ compareAtPrice: Number(event.target.value) })}
                aria-label="Prix habituel"
              />
              <span className="text-sm text-muted-foreground">€</span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">Par {item.packagingLabel.replace("/", "")}</p>
          </div>
          <div className="rounded-xl bg-catalog-badge-cream p-3">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">Prix Promo (€)</p>
              {draft.discountPercent != null && (
                <Chip tone="danger" size="xs">
                  -{draft.discountPercent}%
                </Chip>
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <Input
                type="number"
                step="0.05"
                min={0}
                variant="plain"
                className="!p-0"
                inputClassName="text-xl font-bold text-foreground-strong"
                value={draft.price}
                onChange={(event) => onDraftChange({ price: Number(event.target.value) })}
                aria-label="Prix promotionnel"
              />
              <span className="text-sm text-muted-foreground">€</span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">Gain client : {formatPrice(gain)}</p>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold text-muted-foreground">Remise express :</p>
          <div className="flex gap-2">
            {getQuickDiscountPercents().map((percent) => (
              <Button key={percent} variant="soft" className="flex-1 justify-center" onClick={() => onQuickDiscount(percent)}>
                -{percent}%
              </Button>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between gap-3 text-sm font-semibold text-foreground-strong">
          <span>
            Activer une promotion
            <span className="block text-xs font-normal text-muted-foreground">Prix barré affiché aux clients et produit listé dans les bons plans</span>
          </span>
          <Checkbox checked={draft.isPromo} onChange={(event) => onDraftChange({ isPromo: event.target.checked })} />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-catalog-chip p-3">
            <p className="text-xs text-muted-foreground">Période promotionnelle</p>
            <p className="mt-1 text-sm font-bold text-foreground-strong">
              {item.promoStartIso && item.promoEndIso
                ? `${new Date(item.promoStartIso).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" })} – ${new Date(item.promoEndIso).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" })}`
                : "Non définie"}
            </p>
            <a href={routes.commercant.stockAntiGaspi(item.id)} className="mt-1 inline-block text-xs font-semibold text-foreground-strong underline">
              Modifier les dates
            </a>
          </div>
          <div className="rounded-xl bg-catalog-chip p-3">
            <p className="text-xs text-muted-foreground">Alloué à l&apos;offre</p>
            <p className="mt-1 flex items-center gap-1 text-sm font-bold text-foreground-strong">
              <Icon name="archive" size={16} decorative />
              {draft.allocatedQuantity ?? item.stockQuantity} {item.stockUnit}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {item.stockQuantity > 0 ? Math.round(((draft.allocatedQuantity ?? item.stockQuantity) / item.stockQuantity) * 100) : 0}% du stock actuel
            </p>
          </div>
        </div>
      </Card>

      <div className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-30 px-4 md:static md:px-0">
        <Button variant="primary-lg" onClick={onSave} disabled={isSaving}>
          <Icon name="check-circle" size={18} decorative />
          {isSaving ? "Enregistrement…" : "Enregistrer les modifications"}
        </Button>
      </div>
    </Container>
  );
}
