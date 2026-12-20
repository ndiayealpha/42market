"use client";

import { PRODUCT_GALLERY_MAX } from "@42markets/contracts";
import { useState, type ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { Switch } from "@/src/components/atoms/Switch/Switch";
import { formatEditorialTag } from "@/src/domain/catalog";
import {
  describeExpiry,
  getQuickDiscountPercents,
  parseAmount,
  type MerchantProductSheetDraft,
  PRODUCT_TAG_OPTIONS,
  type MerchantStockItem,
  type StockFilter,
  type StockFilterCounts,
} from "@/src/domain/merchant-stock";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { MerchantPageHeader } from "./MerchantPageHeader";
import { ProductPhotosEditor } from "./ProductPhotosEditor";
import { MerchantStockIcon } from "./MerchantStockIcons";
import { StockButton, StockButtonLink, StockInset, StockPanel, StockPanelTitle, StockPill } from "./MerchantStockUi";
import { StockTabs } from "./MerchantStocksTemplate";


export interface MerchantProductSheetTemplateProps {
  item: MerchantStockItem;
  draft: MerchantProductSheetDraft;
  onDraftChange: (patch: Partial<MerchantProductSheetDraft>) => void;
  onSave: () => void;
  isSaving: boolean;
  /** Validation message under the save button (price incoherent…). */
  saveError: string | null;
  /** Main photo + the shop's extras, in order (see `ProductPhotosEditor`). */
  onPhotosChange?: (photos: string[]) => void;
  isSavingPhotos?: boolean;
  onDelete: () => void;
  isDeleting: boolean;
  /** False for a MEMBER or a suspended shop: everything read-only. */
  canWrite: boolean;
  counts: StockFilterCounts | null;
  getFilterHref: (filter: StockFilter) => string;
  now: Date;
}


const NUMBER_INPUT =
  "h-11 w-full min-w-0 border border-catalog-line-strong bg-surface px-3 text-[22px] font-semibold text-(--merchant-ink,var(--foreground-strong)) focus:border-foreground-strong focus:outline-none disabled:bg-auth-input-tint disabled:opacity-80";
const SMALL_INPUT = "h-9 w-full border border-catalog-line-strong bg-surface px-3 text-sm text-foreground-strong focus:border-foreground-strong focus:outline-none disabled:opacity-70";

function PriceBox({ label, hint, children, emphasized = false }: { label: string; hint: ReactNode; children: ReactNode; emphasized?: boolean }) {
  return (
    <div className={`flex min-w-0 flex-col gap-2 border p-3.5 ${emphasized ? "border-catalog-faint bg-surface" : "border-auth-input-border bg-auth-input-tint"}`}>
      <p className="text-[13px] text-catalog-text-secondary">{label}</p>
      {children}
      <p className="text-xs text-catalog-text-secondary">{hint}</p>
    </div>
  );
}

const STAGES = (item: MerchantStockItem, draftActive: boolean) => [
  { label: "En vente", on: draftActive && item.stockQuantity > 0, tone: "dark" },
  { label: "Nouveauté", on: item.isNew, tone: "plain" },
  { label: "Stock bas", on: item.status === "low-stock", tone: "plain" },
  { label: "Date courte", on: item.isShortDated, tone: "cream" },
  { label: "Rupture", on: item.isActive && item.stockQuantity <= 0, tone: "danger" },
  { label: "Masqué", on: !draftActive, tone: "plain" },
];

/** Figma "Fiche produit" (239-6929): every field below is a real product column, saved in one PATCH. */
export function MerchantProductSheetTemplate(props: MerchantProductSheetTemplateProps) {
  const { item, draft, onDraftChange, onSave, isSaving, saveError, onPhotosChange, isSavingPhotos = false, onDelete, isDeleting, canWrite, counts, getFilterHref, now } = props;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const reference = parseAmount(draft.referencePrice);
  const price = parseAmount(draft.price);
  const discount = draft.isPromo && reference > 0 && price > 0 && price < reference ? Math.round((1 - price / reference) * 100) : 0;
  const readOnly = !canWrite;
  const expiry = draft.expiry ? describeExpiry(new Date(`${draft.expiry}T23:59:00`).toISOString(), now) : null;

  function setDiscount(percent: number) {
    const base = reference > 0 ? reference : item.price;
    onDraftChange({ isPromo: percent > 0, price: (Math.round(base * (1 - percent / 100) * 100) / 100).toFixed(2), referencePrice: base.toFixed(2) });
  }

  const showcaseBadges: Array<{ label: string; tone: "success" | "cream" | "dark" | "plain" }> = [
    ...(draft.tag ? [{ label: formatEditorialTag(draft.tag), tone: "success" as const }] : []),
    ...(discount > 0 ? [{ label: `Promo -${discount}%`, tone: "dark" as const }] : []),
    ...(item.status === "low-stock" ? [{ label: "Stock limité", tone: "cream" as const }] : []),
    ...(item.isNew ? [{ label: "Nouveau", tone: "plain" as const }] : []),
    ...(item.origin ? [{ label: item.origin, tone: "plain" as const }] : []),
  ];

  return (
    <div className="flex flex-col gap-6 px-4 py-6 pb-28 md:px-6 md:pb-12 xl:px-0">
      <MerchantPageHeader title="Fiche produit" backHref={routes.commercant.stocks} backLabel="Retour aux stocks" />
      {counts && <StockTabs activeFilter={null} counts={counts} getFilterHref={getFilterHref} withRule={false} />}

      {readOnly && (
        <p role="note" className="border border-catalog-line-strong bg-surface px-4 py-3 text-sm text-catalog-text-secondary">
          Lecture seule : votre rôle dans cette épicerie ne permet pas de modifier le stock.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <StockPanel className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex shrink-0 flex-col items-center gap-1.5">
            <div className="relative h-24 w-24 border border-catalog-line bg-surface">
              <ProductImage src={item.image.src} alt={item.image.alt} aspectRatio="1/1" sizes="96px" className="h-full w-full" />
              <span className="absolute bottom-1.5 left-1/2 max-w-[90px] -translate-x-1/2 truncate rounded-full bg-foreground-strong px-2 py-0.5 text-[11px] font-semibold text-white">{item.packagingLabel}</span>
            </div>
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap gap-1.5">
              {item.sku && <span className="rounded-full bg-catalog-chip px-2.5 py-0.5 text-xs text-catalog-text-secondary">Réf #{item.sku}</span>}
              {item.origin && <span className="rounded-full bg-catalog-chip px-2.5 py-0.5 text-xs text-catalog-text-secondary">Origine {item.origin}</span>}
              {item.tag && <span className="rounded-full border border-[#e9dca7] bg-catalog-badge-cream px-2.5 py-0.5 text-xs font-semibold text-foreground-strong">{formatEditorialTag(item.tag)}</span>}
            </div>
            <h2 className="mt-2 font-heading text-[26px] leading-8 font-semibold text-(--merchant-ink,var(--foreground-strong))">{item.name}</h2>
            <p className="mt-1 text-[15px] text-catalog-text-secondary">{[item.catalog?.brand, item.category, item.packagingLabel, item.detail].filter(Boolean).join(" • ")}</p>
            {item.catalog && (
              <p className="mt-2 text-xs text-ink-muted">
                Fiche du catalogue 42 Markets · Réf. {item.catalog.reference}
                {item.catalog.gtin ? ` · EAN ${item.catalog.gtin}` : ""} — nom, photo et description sont partagés par toutes les épiceries ; vous gérez ici votre prix, votre stock et votre promotion.
              </p>
            )}
          </div>
        </StockPanel>

        <StockPanel className="flex flex-col gap-4 !p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[17px] font-semibold text-(--merchant-ink,var(--foreground-strong))">Stade du produit</p>
              <p className={`text-[13px] ${draft.isActive ? "text-catalog-success" : "text-catalog-danger"}`}>{draft.isActive ? "Visible en Click & Collect" : "Masqué aux clients"}</p>
            </div>
            <Switch tone="success" checked={draft.isActive} onChange={(checked) => onDraftChange({ isActive: checked })} aria-label="Produit actif en rayon" disabled={readOnly} />
          </div>
          <ul aria-label="États du produit" className="grid grid-cols-3 gap-1.5">
            {STAGES(item, draft.isActive).map((stage) => (
              <li
                key={stage.label}
                aria-current={stage.on ? "true" : undefined}
                className={`flex h-[30px] items-center justify-center border px-1 text-center text-xs ${
                  !stage.on
                    ? "border-catalog-line-strong bg-surface text-catalog-text-secondary opacity-70"
                    : stage.tone === "dark"
                      ? "border-foreground-strong bg-foreground-strong font-semibold text-white"
                      : stage.tone === "cream"
                        ? "border-[#e9dca7] bg-catalog-badge-cream font-semibold text-foreground-strong"
                        : stage.tone === "danger"
                          ? "border-[#f1c9c4] bg-[#fbe9e5] font-semibold text-catalog-danger"
                          : "border-foreground-strong bg-surface font-semibold text-foreground-strong"
                }`}
              >
                {stage.label}
              </li>
            ))}
          </ul>
        </StockPanel>
      </div>

      {onPhotosChange && (
        <StockPanel className="flex flex-col gap-4">
          <StockPanelTitle
            icon={<MerchantStockIcon name="camera" size={20} />}
            title="Photos"
            aside={<span className="text-xs text-ink-muted">Défilent sur la page produit, dans cet ordre</span>}
          />
          <ProductPhotosEditor
            photos={[...(item.image.src ? [item.image.src] : []), ...(item.gallery ?? [])]}
            mainLocked={Boolean(item.catalog && item.image.src)}
            max={1 + PRODUCT_GALLERY_MAX}
            onChange={onPhotosChange}
            disabled={readOnly || isSavingPhotos}
            productName={item.name}
          />
        </StockPanel>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          {/* Prix & Promotion */}
          <StockPanel className="flex flex-col gap-5">
            <StockPanelTitle
              icon={<Icon name="tag" size={20} decorative />}
              title="Prix & Promotion"
              aside={draft.isPromo && discount > 0 ? <StockPill tone="cream" className="!normal-case">{`Remise -${discount}% • Click & Collect`}</StockPill> : undefined}
            />
            <div className="grid grid-cols-3 gap-3">
              <PriceBox label="Prix habituel (€)" hint={draft.isPromo ? "Prix barré" : "Prix de vente"}>
                <div className="flex items-center gap-1.5">
                  <input className={NUMBER_INPUT} inputMode="decimal" value={draft.referencePrice} onChange={(event) => onDraftChange(draft.isPromo ? { referencePrice: event.target.value } : { referencePrice: event.target.value, price: event.target.value })} aria-label="Prix habituel en euros" disabled={readOnly} />
                  <span className="text-lg font-semibold">€</span>
                </div>
              </PriceBox>
              <PriceBox label="Remise libre (%)" hint={discount > 0 ? `-${formatPrice(reference - price)} / unité` : "Aucune remise"}>
                <div className="flex items-center gap-1.5">
                  <input
                    className={`${NUMBER_INPUT} text-catalog-danger`}
                    inputMode="numeric"
                    value={discount > 0 ? String(discount) : ""}
                    placeholder="0"
                    onChange={(event) => {
                      const percent = Number(event.target.value);
                      if (Number.isFinite(percent) && percent >= 0 && percent < 100) setDiscount(percent);
                    }}
                    aria-label="Remise en pourcentage"
                    disabled={readOnly}
                  />
                  <span className="text-lg font-semibold text-catalog-danger">%</span>
                </div>
              </PriceBox>
              <PriceBox label="Prix final (€)" hint="Prix affiché client" emphasized>
                <div className="flex items-center gap-1.5">
                  <input className={NUMBER_INPUT} inputMode="decimal" value={draft.price} onChange={(event) => onDraftChange({ price: event.target.value, isPromo: parseAmount(event.target.value) < reference })} aria-label="Prix final en euros" disabled={readOnly} />
                  <span className="text-lg font-semibold">€</span>
                </div>
              </PriceBox>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold tracking-[0.06em] text-catalog-text-secondary uppercase">Raccourcis remise & prix :</p>
              <div className="flex flex-wrap gap-2">
                {[...getQuickDiscountPercents(), 50].map((percent) => (
                  <StockButton key={percent} tone="soft" size="sm" className="min-w-14" onClick={() => setDiscount(percent)} disabled={readOnly} aria-pressed={discount === percent}>
                    -{percent}%
                  </StockButton>
                ))}
                <StockButton tone="cream" size="sm" onClick={() => onDraftChange({ price: (Math.round(price * 10) / 10).toFixed(2), isPromo: Math.round(price * 10) / 10 < reference })} disabled={readOnly || !(price > 0)}>
                  Prix rond
                </StockButton>
                <StockButton tone="danger-outline" size="sm" onClick={() => setDiscount(0)} disabled={readOnly || !draft.isPromo}>
                  Sans remise
                </StockButton>
              </div>
            </div>

            <StockInset className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[15px] font-semibold text-(--merchant-ink,var(--foreground-strong))">Mécanique promotionnelle</p>
                <span className="text-xs text-ink-muted">Remises & prix</span>
              </div>
              <div className="flex flex-wrap gap-1.5" role="list" aria-label="Familles d'offres">
                <span role="listitem" className="bg-foreground-strong px-3 py-1.5 text-xs font-semibold text-white">
                  Remises & Prix
                </span>
                {["Lots & Quantités", "Fidélité & Codes", "Saisonnier & Anim."].map((family) => (
                  <span key={family} role="listitem" title="Bientôt disponible" className="border border-catalog-line-strong bg-surface px-3 py-1.5 text-xs text-catalog-text-secondary opacity-60">
                    {family} <span className="sr-only">(bientôt disponible)</span>
                  </span>
                ))}
              </div>
              <p className="text-[13px] text-catalog-text-secondary">
                Type d&apos;offre appliqué : <strong className="text-foreground-strong">Remise immédiate (prix barré)</strong> • Canal : <strong className="text-foreground-strong">Click & Collect</strong>
              </p>
            </StockInset>

            <div className="grid grid-cols-2 gap-3">
              <StockInset className="flex flex-col gap-2 !p-3.5">
                <label htmlFor="promo-start" className="text-[13px] text-catalog-text-secondary">
                  Début de l&apos;offre
                </label>
                <input id="promo-start" type="date" className={SMALL_INPUT} value={draft.promoStart} onChange={(event) => onDraftChange({ promoStart: event.target.value })} disabled={readOnly || !draft.isPromo} />
              </StockInset>
              <StockInset className="flex flex-col gap-2 !p-3.5">
                <label htmlFor="promo-end" className="text-[13px] text-catalog-text-secondary">
                  Fin de l&apos;offre
                </label>
                <input id="promo-end" type="date" className={SMALL_INPUT} value={draft.promoEnd} min={draft.promoStart || undefined} onChange={(event) => onDraftChange({ promoEnd: event.target.value })} disabled={readOnly || !draft.isPromo} />
              </StockInset>
            </div>

            <StockInset className="flex items-center gap-4">
              <MerchantStockIcon name="percent" size={20} />
              <label htmlFor="promo-toggle" className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-(--merchant-ink,var(--foreground-strong))">Activer la promotion sur la boutique</span>
                <span className="block text-[13px] text-catalog-text-secondary">Prix barré affiché aux clients et produit listé dans les bons plans</span>
              </label>
              <input
                id="promo-toggle"
                type="checkbox"
                className="h-[22px] w-[22px] shrink-0 accent-foreground-strong"
                checked={draft.isPromo}
                onChange={(event) => (event.target.checked ? setDiscount(discount > 0 ? discount : 10) : setDiscount(0))}
                disabled={readOnly}
              />
            </StockInset>
          </StockPanel>

          {/* Date courte & Anti-gaspi */}
          <StockPanel className="flex flex-col gap-4">
            <StockPanelTitle icon={<MerchantStockIcon name="hourglass" size={20} className="text-catalog-danger" />} title="Date courte & Anti-Gaspi" />
            <p className="text-[15px] text-catalog-text-secondary">
              {item.expirationDateIso ? (
                <>
                  DDM enregistrée : <strong className="text-foreground-strong">{new Date(item.expirationDateIso).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}</strong> ({describeExpiry(item.expirationDateIso, now).label.toLowerCase()})
                  {item.isShortDated && item.isPromo ? " • prix flash en cours" : ""}
                </>
              ) : (
                "Aucune date de durabilité enregistrée pour ce produit."
              )}
            </p>
            {canWrite && (
              <StockButtonLink href={routes.commercant.stockAntiGaspi(item.id)} tone="cream" size="lg" icon={<Icon name="zap" size={16} decorative />} className="w-full">
                Activer une offre date courte (vente flash)
              </StockButtonLink>
            )}
          </StockPanel>
        </div>

        <div className="flex flex-col gap-6">
          {/* Stock & Seuils */}
          <StockPanel className="flex flex-col gap-5">
            <StockPanelTitle
              icon={<MerchantStockIcon name="clipboard-check" size={20} />}
              title="Stock & Seuils"
              aside={item.allocatedQuantity ? <StockPill tone="warning" className="!normal-case">{`${item.allocatedQuantity} réservé(s)`}</StockPill> : undefined}
            />
            <StockInset className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[15px] font-semibold text-(--merchant-ink,var(--foreground-strong))">Quantité disponible</p>
                <p className="text-[13px] text-catalog-text-secondary">En {item.stockUnit} • {item.packagingLabel}</p>
              </div>
              <div className="flex items-center gap-3">
                <button type="button" className="flex h-9 w-9 items-center justify-center border border-catalog-line-strong bg-surface disabled:opacity-40" onClick={() => onDraftChange({ stockQuantity: Math.max(0, draft.stockQuantity - 1) })} disabled={readOnly || draft.stockQuantity <= 0} aria-label="Retirer une unité">
                  <Icon name="minus" size={16} decorative />
                </button>
                <input
                  className="w-14 bg-transparent text-center text-2xl font-semibold text-(--merchant-ink,var(--foreground-strong)) focus:outline-none"
                  inputMode="numeric"
                  value={draft.stockQuantity}
                  onChange={(event) => {
                    const next = Number(event.target.value);
                    if (Number.isInteger(next) && next >= 0 && next <= 100_000) onDraftChange({ stockQuantity: next });
                  }}
                  aria-label="Quantité disponible"
                  disabled={readOnly}
                />
                <button type="button" className="flex h-9 w-9 items-center justify-center border border-catalog-line-strong bg-surface disabled:opacity-40" onClick={() => onDraftChange({ stockQuantity: draft.stockQuantity + 1 })} disabled={readOnly} aria-label="Ajouter une unité">
                  <Icon name="plus" size={16} decorative />
                </button>
              </div>
            </StockInset>
            <div className="grid grid-cols-2 gap-3">
              <StockInset className="flex flex-col gap-2 !p-3.5">
                <label htmlFor="low-threshold" className="text-[13px] text-catalog-text-secondary">
                  Seuil alerte stock bas
                </label>
                <div className="flex items-center gap-2">
                  <input id="low-threshold" inputMode="numeric" className={SMALL_INPUT} value={draft.lowStockThreshold} onChange={(event) => onDraftChange({ lowStockThreshold: event.target.value })} disabled={readOnly} />
                  <span className="text-[13px] text-catalog-text-secondary">{item.stockUnit}</span>
                </div>
              </StockInset>
              <StockInset className="flex flex-col gap-2 !p-3.5">
                <label htmlFor="expiry" className="flex justify-between gap-2 text-[13px] text-catalog-text-secondary">
                  Date limite (DDM)
                  {expiry && <span className={expiry.tone === "neutral" ? "text-catalog-success" : "text-catalog-danger"}>{expiry.label}</span>}
                </label>
                <input id="expiry" type="date" className={SMALL_INPUT} value={draft.expiry} onChange={(event) => onDraftChange({ expiry: event.target.value })} disabled={readOnly} />
              </StockInset>
            </div>
          </StockPanel>

          {/* Attractivité & Badges */}
          <StockPanel className="flex flex-col gap-4">
            <StockPanelTitle icon={<MerchantStockIcon name="badge" size={20} />} title="Attractivité & Badges" aside={<span className="text-[13px] text-catalog-text-secondary">{showcaseBadges.length} actif{showcaseBadges.length > 1 ? "s" : ""}</span>} />
            <div>
              <p className="mb-2 text-[15px] text-catalog-text-secondary">Badges affichés en vitrine :</p>
              {showcaseBadges.length === 0 ? (
                <p className="text-[13px] text-ink-muted">Aucun badge pour l&apos;instant.</p>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {showcaseBadges.map((badge) => (
                    <li
                      key={badge.label}
                      className={`rounded-full px-3 py-1 text-[13px] font-semibold ${
                        badge.tone === "success"
                          ? "bg-catalog-success text-white"
                          : badge.tone === "dark"
                            ? "bg-foreground-strong text-white"
                            : badge.tone === "cream"
                              ? "border border-[#e9dca7] bg-catalog-badge-cream text-foreground-strong"
                              : "border border-catalog-line-strong bg-surface text-foreground-strong"
                      }`}
                    >
                      {badge.label}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-2 text-xs text-ink-muted">Promo, stock limité et nouveauté s&apos;affichent d&apos;eux-mêmes selon le prix, le stock et la date d&apos;ajout.</p>
            </div>
            <StockInset>
              <p id="tag-picker-label" className="mb-3 text-[13px] text-catalog-text-secondary">
                Badge éditorial (un au choix, en 1 clic) :
              </p>
              <div role="radiogroup" aria-labelledby="tag-picker-label" className="flex flex-wrap gap-2">
                {PRODUCT_TAG_OPTIONS.map((option) => {
                  const checked = draft.tag === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      onClick={() => onDraftChange({ tag: checked ? undefined : option.value })}
                      disabled={readOnly}
                      className={`h-8 border px-3 text-[13px] disabled:opacity-60 ${checked ? "border-foreground-strong bg-foreground-strong text-white" : "border-catalog-line-strong bg-surface text-foreground-strong hover:bg-catalog-chip"}`}
                    >
                      {checked ? "✓ " : "+ "}
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </StockInset>
          </StockPanel>

          {/* Actions */}
          <StockPanel className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <StockButtonLink href={routes.commercant.stockPoster(item.id)} tone="cream" size="lg" icon={<Icon name="printer" size={16} decorative />}>
                Affiche promo A4
              </StockButtonLink>
              <StockButtonLink href={routes.commercant.stockPoster(item.id)} tone="outline" size="lg" icon={<Icon name="qr-code" size={16} decorative />}>
                Étiquette QR
              </StockButtonLink>
            </div>
            {canWrite && (
              <>
                <StockButton size="lg" className="min-h-12 w-full" icon={<Icon name="check-circle" size={18} decorative />} onClick={onSave} disabled={isSaving} aria-busy={isSaving}>
                  {isSaving ? "Enregistrement…" : "Enregistrer les modifications"}
                </StockButton>
                {saveError && (
                  <p role="alert" className="text-sm text-catalog-danger">
                    {saveError}
                  </p>
                )}
                {confirmDelete ? (
                  <div role="alertdialog" aria-label="Confirmer la suppression" className="flex flex-col gap-2 border border-[#f1c9c4] bg-[#fbe9e5] p-3">
                    <p className="text-sm font-semibold text-catalog-danger">Retirer « {item.name} » de votre épicerie ?{item.catalog ? " La fiche reste dans le catalogue 42 Markets." : ""}</p>
                    <div className="flex gap-2">
                      <StockButton tone="outline" size="sm" onClick={() => setConfirmDelete(false)}>
                        Annuler
                      </StockButton>
                      <StockButton tone="danger" size="sm" onClick={onDelete} disabled={isDeleting} aria-busy={isDeleting}>
                        {isDeleting ? "Suppression…" : "Retirer du catalogue"}
                      </StockButton>
                    </div>
                  </div>
                ) : (
                  <StockButton tone="danger-outline" className="w-full" icon={<Icon name="trash" size={14} decorative />} onClick={() => setConfirmDelete(true)}>
                    Retirer ce produit du catalogue
                  </StockButton>
                )}
              </>
            )}
            <p className="text-center text-[13px] text-catalog-text-secondary">Modifications propagées instantanément sur l&apos;application client 42 Markets</p>
          </StockPanel>
        </div>
      </div>
    </div>
  );
}
