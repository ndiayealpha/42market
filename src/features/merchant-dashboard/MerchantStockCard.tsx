"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { Badge, type BadgeColor } from "@/src/components/atoms/Badge/Badge";
import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { Chip } from "@/src/components/atoms/Chip/Chip";
import { Input } from "@/src/components/atoms/Input/Input";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { ProgressBar } from "@/src/components/atoms/ProgressBar/ProgressBar";
import { QuantityStepper } from "@/src/components/atoms/QuantityStepper/QuantityStepper";
import { Switch } from "@/src/components/atoms/Switch/Switch";
import { formatStockAvailability, type MerchantStockItem, type StockFilter } from "@/src/domain/merchant-stock";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

const BADGE_TONE_COLOR: Record<"danger" | "warning" | "info" | "success", BadgeColor> = {
  danger: "danger",
  warning: "info",
  info: "info",
  success: "success",
};

export interface MerchantStockCardProps {
  item: MerchantStockItem;
  /** Which filter tab this card renders under — drives the action row, same "one card, config-driven" rule as `NotificationCard`. */
  filter: StockFilter;
  onToggleActive: (id: string, isActive: boolean) => void;
  onAdjustStock: (id: string, stockQuantity: number) => void;
  onRestock: (id: string, addedQuantity: number) => void;
  onQuickFlashSale: (id: string) => void;
  onStub: (message: string) => void;
}

/** One merchant inventory row, reused across every "Stocks" filter tab — only the footer action row changes per `filter` (rule O: no per-screen duplicate card). */
export function MerchantStockCard({ item, filter, onToggleActive, onAdjustStock, onRestock, onQuickFlashSale, onStub }: MerchantStockCardProps) {
  return (
    <Card variant="outlined" className="flex flex-col gap-3">
      <div className="flex gap-3">
        <ProductImage
          src={item.image.src}
          alt={item.image.alt}
          aspectRatio="1/1"
          sizes="72px"
          className="h-[72px] w-[72px] shrink-0 rounded-lg"
          topLeft={item.discountPercent != null ? <Chip tone="promo" size="sm" className="font-bold">{`-${item.discountPercent}%`}</Chip> : undefined}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            {item.badge && (
              <Badge variant="label" color={BADGE_TONE_COLOR[item.badge.tone]} uppercase={false}>
                {item.badge.label}
              </Badge>
            )}
            {filter === "actifs" && <Switch checked={item.isActive} onChange={(checked) => onToggleActive(item.id, checked)} aria-label={`Rendre ${item.name} ${item.isActive ? "inactif" : "actif"}`} className="ml-auto" />}
            {(filter === "rupture" || filter === "stock-bas") && (
              <Switch checked={item.isActive} onChange={(checked) => onToggleActive(item.id, checked)} aria-label={`Rendre ${item.name} ${item.isActive ? "inactif" : "actif"}`} className="ml-auto" />
            )}
          </div>
          <Link href={routes.commercant.stockDetail(item.id)} className="mt-0.5 block truncate font-heading text-sm font-bold text-foreground-strong">
            {item.name}
          </Link>
          {(item.origin || item.detail) && <p className="truncate text-xs text-muted-foreground">{[item.origin, item.detail].filter(Boolean).join(" • ")}</p>}
          <p className="mt-1 flex items-baseline gap-1.5">
            <span className="text-sm font-bold text-foreground-strong">
              {formatPrice(item.price)}
              {item.packagingLabel}
            </span>
            {item.compareAtPrice != null && <del className="text-xs text-catalog-faint">{formatPrice(item.compareAtPrice)}</del>}
          </p>
          {(filter === "date-courte" || filter === "nouveautes") && <p className="text-xs font-semibold text-foreground-strong">{formatStockAvailability(item)}</p>}
        </div>
      </div>

      {item.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {item.tags.map((tag) => (
            <Chip key={tag} tone="cream" size="xs">
              {tag}
            </Chip>
          ))}
        </div>
      )}

      {filter === "actifs" && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            {item.status === "out-of-stock" ? "Épuisé" : "En stock"} • {formatStockAvailability(item)}
          </span>
          <QuantityStepper value={Math.max(item.stockQuantity, 1)} max={999} onChange={(value) => onAdjustStock(item.id, value)} />
        </div>
      )}

      {(filter === "stock-bas" || filter === "rupture") && (
        <>
          {item.lowStockThreshold != null && (
            <ProgressBar
              value={(item.stockQuantity / item.lowStockThreshold) * 100}
              tone="danger"
              aria-label={`Stock restant pour ${item.name}`}
              aria-valuetext={`${item.stockQuantity} sur ${item.lowStockThreshold}`}
            />
          )}
          <RestockRow item={item} onRestock={onRestock} onStub={onStub} />
        </>
      )}

      {filter === "promo" && (
        <div className="flex gap-2">
          <Button variant="soft" className="flex-1 justify-center" onClick={() => onStub("Modification du prix barré — à venir")}>
            Modifier prix barré
          </Button>
          <Button variant="soft" className="flex-1 justify-center" onClick={() => onStub("Affiche vitrine — à venir")}>
            Affiche vitrine
          </Button>
        </div>
      )}

      {filter === "date-courte" && (
        <div className="flex gap-2">
          <Button variant="primary-md" className="flex-1 justify-center" onClick={() => onQuickFlashSale(item.id)}>
            Vente flash immédiate
          </Button>
          <Link href={routes.commercant.stockAntiGaspi(item.id)} className="flex flex-1 items-center justify-center rounded-lg border border-border px-3 py-2 text-sm font-semibold text-foreground-strong">
            Ajuster le prix
          </Link>
        </div>
      )}

      {filter === "nouveautes" && (
        <div className="flex gap-2">
          <Button variant="soft" className="flex-1 justify-center" onClick={() => onStub("Publication en story — à venir")}>
            Publier en story
          </Button>
          <Button variant="soft" className="flex-1 justify-center" onClick={() => onStub("Impression d'étiquette prix — à venir")}>
            Étiquette prix
          </Button>
        </div>
      )}
    </Card>
  );
}

function RestockRow({ item, onRestock, onStub }: { item: MerchantStockItem; onRestock: (id: string, addedQuantity: number) => void; onStub: (message: string) => void }) {
  const [draft, setDraft] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = Number(draft);
    if (Number.isFinite(parsed) && parsed > 0) {
      onRestock(item.id, parsed);
      setDraft("");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2">
      <Input
        type="number"
        min={1}
        inputMode="numeric"
        placeholder="réapprovisionnement"
        variant="bordered"
        className="flex-1"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        aria-label={`Quantité à réapprovisionner pour ${item.name}`}
      />
      <Button type="submit" variant="primary-md">
        Valider
      </Button>
      {item.substituteItemId && (
        <Button variant="soft" onClick={() => onStub("Substitut appliqué — à venir")}>
          Substitut
        </Button>
      )}
    </form>
  );
}
