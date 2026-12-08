"use client";

import { useState, type ReactNode } from "react";

import type { MerchantAisleDto, ProductTagDto } from "@42markets/contracts";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { NEW_PRODUCT_DAYS, PRODUCT_TAG_OPTIONS, STOCK_SORT_OPTIONS, type StockFilter, type StockFilterCounts, type StockSort } from "@/src/domain/merchant-stock";
import { useMerchantStockPage } from "@/src/hooks/useMerchantStock";

import { MerchantStockIcon } from "./MerchantStockIcons";
import { StockButton, StockIconTile, StockSheet } from "./MerchantStockUi";

export interface StockPanelSelection {
  filter: StockFilter;
  rayon?: string;
  tag?: ProductTagDto;
  sort: StockSort;
}

export interface MerchantStockFiltersSheetProps {
  open: boolean;
  onClose: () => void;
  initial: StockPanelSelection;
  search: string;
  aisles: MerchantAisleDto[];
  counts: StockFilterCounts;
  onApply: (selection: StockPanelSelection) => void;
}

const STATUS_ROWS: ReadonlyArray<{ filter: StockFilter; title: string; description: string; icon: ReactNode; tile: "cream" | "chip" | "success" }> = [
  { filter: "promo", title: "En promotion", description: "Prix barrés et ventes flash en cours", icon: <MerchantStockIcon name="flame" size={18} />, tile: "cream" },
  { filter: "nouveautes", title: "Nouveautés & Arrivages", description: `Ajoutés il y a moins de ${NEW_PRODUCT_DAYS} jours`, icon: <MerchantStockIcon name="badge" size={18} />, tile: "chip" },
  { filter: "date-courte", title: "Dates courtes", description: "DDM dans 3 jours ou moins", icon: <MerchantStockIcon name="hourglass" size={18} />, tile: "success" },
];

function SectionTitle({ icon, title, aside }: { icon: ReactNode; title: string; aside?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-[13px] font-bold text-(--merchant-ink,var(--foreground-strong))">
        {icon}
        {title}
      </h3>
      {aside && <span className="text-xs text-ink-muted">{aside}</span>}
    </div>
  );
}

function RadioMark({ checked }: { checked: boolean }) {
  return (
    <span aria-hidden className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-[1.5px] ${checked ? "border-foreground-strong bg-foreground-strong text-white" : "border-catalog-faint bg-surface"}`}>
      {checked && <MerchantStockIcon name="check" size={11} />}
    </span>
  );
}

/**
 * Figma "Filtres de l'inventaire": aisle (with real per-aisle counts),
 * commercial status (= the promo / nouveautés / date-courte chips), the
 * product's showcase badge, and the sort — all applied by apps/api. The
 * apply button shows the real number of matching products.
 */
export function MerchantStockFiltersSheet({ open, onClose, initial, search, aisles, counts, onApply }: MerchantStockFiltersSheetProps) {
  if (!open) return null;
  return <FiltersSheetBody onClose={onClose} initial={initial} search={search} aisles={aisles} counts={counts} onApply={onApply} />;
}

function FiltersSheetBody({ onClose, initial, search, aisles, counts, onApply }: Omit<MerchantStockFiltersSheetProps, "open">) {
  const [draft, setDraft] = useState<StockPanelSelection>(initial);
  const preview = useMerchantStockPage(draft.filter, search, { limit: 1, rayon: draft.rayon, tag: draft.tag, sort: draft.sort });
  const patch = (next: Partial<StockPanelSelection>) => setDraft((current) => ({ ...current, ...next }));
  const reset: StockPanelSelection = { filter: initial.filter === "promo" || initial.filter === "nouveautes" || initial.filter === "date-courte" ? "actifs" : initial.filter, sort: "rayon" };
  const criteria = [draft.rayon, draft.tag, draft.sort !== "rayon" ? draft.sort : undefined].filter(Boolean).length;
  const matching = preview.isLoading ? "…" : String(preview.totalCount);

  return (
    <StockSheet
      open
      onClose={onClose}
      title="Filtres de l'inventaire"
      header={
        <div className="flex items-start gap-3">
          <StockIconTile tone="chip">
            <Icon name="sliders" size={18} decorative />
          </StockIconTile>
          <div>
            <p className="font-heading text-[26px] leading-8 font-semibold text-(--merchant-ink,var(--foreground-strong))">Filtres de l&apos;inventaire</p>
            <p className="mt-1 text-xs text-catalog-text-secondary" aria-live="polite">
              {criteria} critère{criteria > 1 ? "s" : ""} actif{criteria > 1 ? "s" : ""} • {matching} produit{matching === "1" ? "" : "s"} correspondant{matching === "1" ? "" : "s"}
            </p>
          </div>
        </div>
      }
      headerActions={
        <button type="button" onClick={() => setDraft(reset)} className="h-8 shrink-0 border border-catalog-line-strong bg-auth-input-tint px-3 text-[13px] font-semibold text-foreground-strong hover:bg-catalog-chip">
          Réinitialiser
        </button>
      }
      footer={
        <>
          <StockButton tone="outline" size="lg" className="flex-1" onClick={() => setDraft(reset)}>
            Effacer tout
          </StockButton>
          <StockButton size="lg" className="flex-[1.6]" onClick={() => onApply(draft)}>
            Appliquer les filtres ({matching})
            <Icon name="arrow-right" size={16} decorative />
          </StockButton>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <section>
          <SectionTitle icon={<Icon name="store" size={15} decorative />} title="Rayons & Catégories" aside={`${aisles.length} rayon${aisles.length > 1 ? "s" : ""}`} />
          <div role="radiogroup" aria-label="Rayon" className="flex flex-col gap-2">
            <button
              type="button"
              role="radio"
              aria-checked={!draft.rayon}
              onClick={() => patch({ rayon: undefined })}
              className={`flex h-11 items-center gap-3 border px-4 text-[15px] font-semibold ${!draft.rayon ? "border-[#cfc6a0] bg-[#e5e0c4] text-foreground-strong" : "border-catalog-line-strong bg-surface text-foreground-strong"}`}
            >
              <MerchantStockIcon name="grid" size={15} />
              <span className="flex-1 text-left">Tous les rayons</span>
              {!draft.rayon && <MerchantStockIcon name="check" size={16} />}
            </button>
            <div className="grid grid-cols-2 gap-2">
              {aisles.map((aisle) => {
                const checked = draft.rayon === aisle.slug;
                return (
                  <button
                    key={aisle.slug}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    onClick={() => patch({ rayon: checked ? undefined : aisle.slug })}
                    className={`flex h-[34px] items-center justify-between gap-2 border px-3 text-[13px] ${checked ? "border-foreground-strong bg-foreground-strong text-white" : "border-catalog-line-strong bg-surface text-foreground-strong hover:bg-auth-input-tint"}`}
                  >
                    <span className="truncate">{aisle.label}</span>
                    <span className={checked ? "text-white/80" : "text-ink-muted"}>{aisle.productCount}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section>
          <SectionTitle icon={<Icon name="tag" size={15} decorative />} title="Statuts commerciaux" />
          <div role="radiogroup" aria-label="Statut commercial" className="flex flex-col gap-2">
            {STATUS_ROWS.map((row) => {
              const checked = draft.filter === row.filter;
              return (
                <button
                  key={row.filter}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  onClick={() => patch({ filter: checked ? "actifs" : row.filter })}
                  className="flex items-center gap-3 bg-surface px-3 py-3 text-left hover:bg-auth-input-tint"
                >
                  <StockIconTile tone={row.tile}>{row.icon}</StockIconTile>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold text-(--merchant-ink,var(--foreground-strong))">
                      {row.title} <span className="font-normal text-ink-muted">({counts[row.filter]})</span>
                    </span>
                    <span className="block text-[13px] text-catalog-text-secondary">{row.description}</span>
                  </span>
                  <RadioMark checked={checked} />
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <SectionTitle icon={<MerchantStockIcon name="badge" size={15} />} title="Badge vitrine" />
          <div role="radiogroup" aria-label="Badge vitrine" className="flex flex-wrap gap-2">
            {PRODUCT_TAG_OPTIONS.map((option) => {
              const checked = draft.tag === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  onClick={() => patch({ tag: checked ? undefined : option.value })}
                  className={`h-8 border px-3 text-[13px] ${checked ? "border-foreground-strong bg-foreground-strong text-white" : "border-catalog-line-strong bg-surface text-foreground-strong hover:bg-auth-input-tint"}`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <SectionTitle icon={<Icon name="sort" size={15} decorative />} title="Tri d'affichage" />
          <div role="radiogroup" aria-label="Tri d'affichage" className="flex flex-col gap-2">
            {STOCK_SORT_OPTIONS.map((option) => {
              const checked = draft.sort === option.value;
              return (
                <button key={option.value} type="button" role="radio" aria-checked={checked} onClick={() => patch({ sort: option.value })} className="flex items-center gap-3 bg-surface px-3 py-3 text-left hover:bg-auth-input-tint">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] text-(--merchant-ink,var(--foreground-strong))">{option.label}</span>
                    <span className="block text-xs text-ink-muted">{option.hint}</span>
                  </span>
                  <RadioMark checked={checked} />
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </StockSheet>
  );
}
