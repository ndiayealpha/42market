"use client";

import { useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { formatEditorialTag } from "@/src/domain/catalog";
import {
  applyDiscountPercent,
  describeExpiry,
  formatStockQuantity,
  getAntiGaspiDiscountPercents,
  toDateInputValue,
  type AntiGaspiDeadlineOption,
  type MerchantStockItem,
} from "@/src/domain/merchant-stock";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { MerchantPageHeader } from "./MerchantPageHeader";
import { MerchantStockIcon } from "./MerchantStockIcons";
import { StepMarker, StockButton, StockButtonLink, StockInset, StockPanel } from "./MerchantStockUi";

export interface MerchantAntiGaspiTemplateProps {
  item: MerchantStockItem;
  now: Date;
  deadlineOptions: AntiGaspiDeadlineOption[];
  /** One of `deadlineOptions`' ids, or "custom" (`customDate`). */
  selectedDeadlineId: string;
  onSelectDeadline: (id: string) => void;
  customDate: string;
  onCustomDateChange: (value: string) => void;
  selectedDiscountPercent: number;
  onSelectDiscount: (percent: number) => void;
  /** Customers who saved the shop as a favorite (null while loading). */
  followerCount: number | null;
  /** Why the followers can't be alerted now — null when they can. */
  alertBlocker: string | null;
  alertFollowers: boolean;
  onAlertFollowersChange: (value: boolean) => void;
  openPoster: boolean;
  onOpenPosterChange: (value: boolean) => void;
  onConfirm: () => void;
  isSaving: boolean;
}

const RECOMMENDED_DISCOUNT = 50;

function SectionTitle({ step, title }: { step: number; title: string }) {
  return (
    <h2 className="flex items-center gap-3 font-heading text-xl font-semibold text-(--merchant-ink,var(--foreground-strong))">
      <StepMarker step={step} />
      {title}
    </h2>
  );
}

const longDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });

/** Figma "Signaler date courte" — product, deadline, express discount, diffusion. */
export function MerchantAntiGaspiTemplate(props: MerchantAntiGaspiTemplateProps) {
  const { item, now, deadlineOptions, selectedDeadlineId, onSelectDeadline, customDate, onCustomDateChange, selectedDiscountPercent, onSelectDiscount, followerCount, alertBlocker, alertFollowers, onAlertFollowersChange, openPoster, onOpenPosterChange, onConfirm, isSaving } = props;
  const [isEditingDate, setEditingDate] = useState(false);
  const reference = item.compareAtPrice ?? item.price;
  const flashPrice = applyDiscountPercent(reference, selectedDiscountPercent);
  const expiry = item.expirationDateIso ? describeExpiry(item.expirationDateIso, now) : null;

  return (
    <div className="grid items-start gap-6 px-4 py-6 pb-28 md:px-6 md:pb-12 xl:px-0 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
      <MerchantPageHeader title="Alerte dates courtes" backHref={routes.commercant.stockDetail(item.id)} backLabel="Retour à la fiche produit" pill={{ label: "Programme Anti-Gaspi", tone: "success", icon: "leaf" }} />

      <div className="flex flex-col gap-6">
        <StockPanel className="flex flex-col gap-5">
          <div className="flex gap-5">
            <div className="relative h-24 w-24 shrink-0">
              <ProductImage src={item.image.src} alt={item.image.alt} aspectRatio="1/1" sizes="96px" className="h-full w-full" />
              {item.tag && <span className="absolute bottom-1 left-1 rounded-full bg-foreground-strong px-2 py-0.5 text-[11px] font-semibold text-white">{formatEditorialTag(item.tag)}</span>}
            </div>
            <div className="min-w-0">
              <p className="font-heading text-[26px] leading-8 font-semibold text-(--merchant-ink,var(--foreground-strong))">{item.name}</p>
              <p className="mt-1 text-xs text-catalog-text-secondary">{[item.sku ? `Réf #${item.sku}` : undefined, item.origin ? `Origine ${item.origin}` : undefined, item.packagingLabel].filter(Boolean).join(" • ")}</p>
              <p className="mt-2 text-[15px] text-catalog-text-secondary">
                Prix unitaire : <strong className="text-2xl font-bold text-(--merchant-ink,var(--foreground-strong))">{formatPrice(reference)}</strong> / {item.packagingLabel}
              </p>
            </div>
          </div>
          <p className="flex items-center gap-3 border border-[#e9dca7] bg-catalog-badge-cream px-6 py-3 text-[15px] font-medium text-foreground-strong">
            <MerchantStockIcon name="alert-triangle" size={18} className="shrink-0 text-catalog-danger" />
            {item.expirationDateIso && expiry
              ? `Date de durabilité minimale : ${longDate(item.expirationDateIso)} (${expiry.label.toLowerCase()})`
              : "Aucune date de durabilité enregistrée : choisissez l'échéance ci-dessous."}
          </p>
        </StockPanel>

        <StockPanel className="flex flex-col gap-5">
          <SectionTitle step={1} title="Échéance" />
          <div role="radiogroup" aria-label="Échéance de l'offre" className="grid grid-cols-2 gap-3">
            {deadlineOptions.map((option, index) => {
              const isSelected = option.id === selectedDeadlineId;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onSelectDeadline(option.id)}
                  className={`flex min-h-[74px] flex-col justify-center gap-1.5 border px-4 text-left ${isSelected ? "border-foreground-strong bg-foreground-strong text-white" : "border-catalog-line-strong bg-auth-input-tint text-foreground-strong hover:bg-catalog-chip"}`}
                >
                  <span className="flex items-center justify-between gap-2 text-[15px] font-semibold">
                    {option.label}
                    {index === 0 && <span className="rounded-full bg-catalog-danger px-2 py-0.5 text-[11px] font-semibold text-white">Urgent</span>}
                    {option.recommended && <span className="rounded-full bg-[#e7e0c0] px-2 py-0.5 text-[11px] font-semibold text-[#1f1c08]">Conseillé</span>}
                  </span>
                  <span className={`text-[13px] ${isSelected ? "text-white/75" : "text-catalog-text-secondary"}`}>
                    {new Date(option.dateIso).toLocaleDateString("fr-FR", { weekday: index > 1 ? "long" : undefined, day: "numeric", month: "long" })} • jusqu&apos;à 23h59
                  </span>
                </button>
              );
            })}
          </div>
          <StockInset className="flex flex-wrap items-center gap-3">
            <Icon name="calendar" size={18} decorative />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-catalog-text-secondary">{selectedDeadlineId === "custom" ? "Date choisie" : "Date d'expiration enregistrée"}</p>
              {isEditingDate ? (
                <input type="date" aria-label="Date d'expiration" className="mt-1 h-9 border border-catalog-line-strong bg-surface px-2 text-sm" value={customDate} min={toDateInputValue(now.toISOString())} onChange={(event) => onCustomDateChange(event.target.value)} />
              ) : (
                <p className="text-[15px] font-semibold text-(--merchant-ink,var(--foreground-strong))">
                  {item.expirationDateIso ? new Date(item.expirationDateIso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "Non renseignée"}
                </p>
              )}
            </div>
            <StockButton tone="cream" size="sm" onClick={() => setEditingDate((value) => !value)} aria-expanded={isEditingDate}>
              {isEditingDate ? "Fermer" : "Modifier"}
            </StockButton>
          </StockInset>
        </StockPanel>

        <StockPanel className="flex flex-col gap-5">
          <SectionTitle step={2} title="Remise express" />
          <div role="radiogroup" aria-label="Remise express" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {getAntiGaspiDiscountPercents().map((percent) => {
              const isSelected = percent === selectedDiscountPercent;
              return (
                <button
                  key={percent}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onSelectDiscount(percent)}
                  className={`flex min-h-[74px] flex-col items-center justify-center gap-1 border ${isSelected ? "border-foreground-strong bg-foreground-strong text-white" : "border-catalog-line-strong bg-auth-input-tint text-foreground-strong hover:bg-catalog-chip"}`}
                >
                  <span className="text-lg font-bold">
                    -{percent}%{percent === RECOMMENDED_DISCOUNT && " ★"}
                  </span>
                  <span className={`text-[13px] ${isSelected ? "font-semibold text-white" : "text-catalog-text-secondary"}`}>{isSelected && percent === RECOMMENDED_DISCOUNT ? "Conseillé" : formatPrice(applyDiscountPercent(reference, percent))}</span>
                </button>
              );
            })}
          </div>
          <p className="bg-auth-input-tint py-4 text-center text-[15px] text-catalog-text-secondary" aria-live="polite">
            Prix flash : <strong className="text-[26px] font-bold text-(--merchant-ink,var(--foreground-strong))">{formatPrice(flashPrice)}</strong>
          </p>
        </StockPanel>
      </div>

      <div className="flex flex-col gap-6">
        <StockPanel className="flex flex-col gap-4">
          <SectionTitle step={3} title="Quantité concernée" />
          <StockInset className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[15px] font-semibold text-(--merchant-ink,var(--foreground-strong))">Stock en rayon</p>
              <p className="text-xs text-catalog-text-secondary">Toute la quantité passe au prix flash</p>
            </div>
            <p className="shrink-0 text-xl font-bold whitespace-nowrap text-(--merchant-ink,var(--foreground-strong))">{formatStockQuantity(item.stockQuantity, item.stockUnit)}</p>
          </StockInset>
        </StockPanel>

        <StockPanel className="flex flex-col gap-4">
          <SectionTitle step={4} title="Diffusion & visibilité" />
          <label className="flex items-start gap-3">
            <Icon name="bell" size={18} decorative className="mt-0.5 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-(--merchant-ink,var(--foreground-strong))">Alerter mes clients abonnés</span>
              <span className="block text-[13px] text-catalog-text-secondary">
                {alertBlocker ?? `Notification dans l'application à ${followerCount ?? "…"} client${(followerCount ?? 0) > 1 ? "s" : ""} (épicerie en favori), une fois par 24 h.`}
              </span>
            </span>
            <input type="checkbox" className="mt-1 h-[22px] w-[22px] shrink-0 accent-foreground-strong" checked={alertFollowers && alertBlocker === null} disabled={alertBlocker !== null} onChange={(event) => onAlertFollowersChange(event.target.checked)} />
          </label>
          <label className="flex items-start gap-3">
            <Icon name="printer" size={18} decorative className="mt-0.5 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-(--merchant-ink,var(--foreground-strong))">Kit de communication</span>
              <span className="block text-[13px] text-catalog-text-secondary">Ouvrir l&apos;affiche vitrine A4/A5 et le partage WhatsApp après activation</span>
            </span>
            <input type="checkbox" className="mt-1 h-[22px] w-[22px] shrink-0 accent-foreground-strong" checked={openPoster} onChange={(event) => onOpenPosterChange(event.target.checked)} />
          </label>
        </StockPanel>

        <StockButton size="lg" className="min-h-12 w-full" icon={<Icon name="zap" size={16} decorative />} onClick={onConfirm} disabled={isSaving} aria-busy={isSaving}>
          {isSaving ? "Activation…" : "Activer l'offre date courte"}
        </StockButton>
        <StockButtonLink href={routes.commercant.stockDetail(item.id)} tone="outline" size="lg" className="min-h-11 w-full">
          Annuler et revenir à la fiche
        </StockButtonLink>
        <p className="flex items-start justify-center gap-2 text-center text-[13px] text-catalog-text-secondary">
          <Icon name="clock" size={14} decorative className="mt-0.5 shrink-0" />
          L&apos;offre sera retirée automatiquement à l&apos;échéance fixée.
        </p>
      </div>
    </div>
  );
}
