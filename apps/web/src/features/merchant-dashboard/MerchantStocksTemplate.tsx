"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { EmptyState } from "@/src/components/molecules/EmptyState/EmptyState";
import { SearchInput } from "@/src/components/molecules/SearchInput/SearchInput";
import { InfiniteLoadMore } from "@/src/features/catalog/InfiniteLoadMore";
import type { MerchantAntiGaspiSummaryDto, MyShopDto } from "@42markets/contracts";

type ShopStatusDto = MyShopDto["status"];

import { NEW_PRODUCT_DAYS, STOCK_FILTER_CONFIG, formatStockValue, type MerchantStockItem, type StockFilter, type StockFilterCounts } from "@/src/domain/merchant-stock";
import { formatPrice, formatTime } from "@/src/lib/format";
import type { MerchantStockSummary } from "@/src/services/merchant-stock.repository";

import { MerchantHeaderPill, MerchantPageHeader, type MerchantHeaderPillProps } from "./MerchantPageHeader";
import { MerchantStockIcon, type MerchantStockIconName } from "./MerchantStockIcons";
import { MerchantStockTable, type StockRowActions } from "./MerchantStockTable";
import { STOCK_COLORS, StockButton, StockButtonLink } from "./MerchantStockUi";

export interface MerchantStocksTemplateProps extends StockRowActions {
  /** The pages loaded so far. */
  items: MerchantStockItem[];
  /** Every product matching the chip, the search and the filters panel. */
  totalCount: number;
  counts: StockFilterCounts;
  summary: MerchantStockSummary | null;
  activeFilter: StockFilter;
  getFilterHref: (filter: StockFilter) => string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  /** Opens the "Filtres de l'inventaire" panel. */
  onOpenFilters: () => void;
  /** How many panel filters (aisle, badge, sort) are on — shown on the filter buttons. */
  activePanelFilterCount: number;
  /** Label of the aisle filtered on, if any ("Filtrer par catégorie" → "Rayon : Fruits"). */
  activeAisleLabel?: string;
  onClearAisle: () => void;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  hasMore: boolean;
  isLoadingMore: boolean;
  isLoadMoreError: boolean;
  onLoadMore: () => void;
  onAddProduct: () => void;
  /** "Date courte" header figures — computed by apps/api over the whole catalog (null while loading). */
  antiGaspi: MerchantAntiGaspiSummaryDto | null;
  onSendFlashAlert: () => void;
  isSendingFlashAlert: boolean;
  /** "Nouvelle alerte": pick a product to declare short-dated. */
  onSignalShortDate: () => void;
  /** Promotions › "Affiche vitrine" target (the first promo listed), null when none. */
  posterHref: string | null;
  /** Promotions › "Créer une promo": focuses the offer configurator. */
  onCreatePromo: () => void;
  /** Promotions › "Configurer une nouvelle offre" card. */
  promoConfigurator?: ReactNode;
  shopStatus: ShopStatusDto | null;
  now: Date;
}

const SKELETON_KEYS = ["skeleton-1", "skeleton-2", "skeleton-3", "skeleton-4", "skeleton-5"];
const FILTERS = Object.keys(STOCK_FILTER_CONFIG) as StockFilter[];

const TAB_ICONS: Record<StockFilter, MerchantStockIconName> = {
  actifs: "clipboard-check",
  "stock-bas": "alert-triangle",
  rupture: "ban",
  promo: "percent",
  "date-courte": "hourglass",
  nouveautes: "badge",
};

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count > 1 ? pluralForm : singular}`;
}

/** Why "Diffuser à tous" can't be used right now — null when it can. */
export function flashAlertBlocker(summary: MerchantAntiGaspiSummaryDto, now: Date): string | null {
  if (summary.nextAlertAtIso && new Date(summary.nextAlertAtIso) > now) return `Clients déjà alertés : prochaine alerte possible à ${formatTime(summary.nextAlertAtIso)}.`;
  if (summary.followerCount === 0) return "Aucun client n'a encore votre épicerie en favori.";
  if (summary.onSaleCount === 0) return "Lancez d'abord une vente flash sur un produit ci-dessous.";
  return null;
}

const SHOP_PILL: Record<ShopStatusDto, MerchantHeaderPillProps> = {
  ACTIVE: { label: "En ligne", tone: "success" },
  PENDING: { label: "En attente de validation", tone: "neutral" },
  SUSPENDED: { label: "Suspendue", tone: "danger" },
};

function titlePill(filter: StockFilter, shopStatus: ShopStatusDto | null, antiGaspi: MerchantAntiGaspiSummaryDto | null): MerchantHeaderPillProps | null {
  switch (filter) {
    case "actifs":
      return shopStatus ? SHOP_PILL[shopStatus] : null;
    case "stock-bas":
      return { label: "Seuil critique", tone: "highlight", icon: undefined };
    case "rupture":
      return { label: "Épuisé", tone: "danger" };
    case "promo":
      return { label: "Actives", tone: "success" };
    case "date-courte":
      return antiGaspi ? { label: `CA potentiel : +${formatPrice(antiGaspi.potentialRevenue)}`, tone: "success" } : null;
    case "nouveautes":
      return { label: "Récents", tone: "neutral" };
  }
}

function Subtitle({ filter, counts, summary, antiGaspi }: { filter: StockFilter; counts: StockFilterCounts; summary: MerchantStockSummary | null; antiGaspi: MerchantAntiGaspiSummaryDto | null }) {
  const strong = (text: string, tone: "ink" | "danger" | "gold" = "ink") => (
    <strong className={`font-semibold ${tone === "danger" ? "text-catalog-danger" : tone === "gold" ? "text-[#7a5f00]" : STOCK_COLORS.ink}`}>{text}</strong>
  );
  switch (filter) {
    case "actifs":
      return summary ? (
        <>
          Inventaire en temps réel • {strong(plural(summary.activeProductCount, "produit"))} {summary.activeProductCount > 1 ? "actifs" : "actif"} sur {plural(summary.activeAisleCount, "rayon")}
        </>
      ) : (
        <>Inventaire en temps réel</>
      );
    case "stock-bas":
      return (
        <>
          Alertes de seuil critique • {strong(plural(counts["stock-bas"], "produit"), "gold")} à réapprovisionner
        </>
      );
    case "rupture":
      return (
        <>
          Produits en rupture ou masqués • {strong(plural(counts.rupture, "article"), "danger")} à réapprovisionner
        </>
      );
    case "promo":
      return (
        <>
          Campagnes en cours • {strong(plural(counts.promo, "offre"))} {counts.promo > 1 ? "actives" : "active"} (prix barrés et ventes flash)
        </>
      );
    case "date-courte":
      return (
        <>
          Antigaspi & Ventes flash locales • {strong(antiGaspi ? plural(antiGaspi.followerCount, "client") : "…")} {antiGaspi && antiGaspi.followerCount > 1 ? "alertables" : "alertable"} (épicerie en favori)
        </>
      );
    case "nouveautes":
      return (
        <>
          Mettez en avant vos derniers arrivages • {strong(plural(counts.nouveautes, "nouveauté"))} ces {NEW_PRODUCT_DAYS} derniers jours
        </>
      );
  }
}

function KpiCard({ label, value, hint, tone = "plain", href }: { label: string; value: ReactNode; hint: ReactNode; tone?: "plain" | "alert"; href?: string }) {
  const body = (
    <>
      <p className={`text-[13px] leading-4 ${tone === "alert" ? "text-catalog-danger" : "text-catalog-text-secondary"}`}>{label}</p>
      <p className={`mt-1 flex items-center gap-2 font-heading text-[32px] leading-[42px] font-semibold ${tone === "alert" ? "text-catalog-danger" : STOCK_COLORS.ink}`}>{value}</p>
      <p className={`text-xs leading-4 ${tone === "alert" ? "text-catalog-danger" : "text-ink-muted"}`}>{hint}</p>
    </>
  );
  const className = `block min-h-28 p-4 ${tone === "alert" ? `border ${STOCK_COLORS.alertCard}` : "bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.05)]"}`;
  return href ? (
    <Link href={href} className={`${className} hover:brightness-[0.99]`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

function HeaderActions(props: MerchantStocksTemplateProps) {
  const { activeFilter, canWrite, onAddProduct, antiGaspi, onSendFlashAlert, isSendingFlashAlert, onSignalShortDate, posterHref, onCreatePromo, now } = props;
  const soon = "Bientôt disponible";
  switch (activeFilter) {
    case "promo":
      return (
        <>
          {posterHref ? (
            <StockButtonLink href={posterHref} tone="cream" size="lg" icon={<Icon name="printer" size={16} decorative />}>
              Affiche vitrine
            </StockButtonLink>
          ) : (
            <StockButton tone="cream" size="lg" icon={<Icon name="printer" size={16} decorative />} disabled title="Aucune promotion en cours">
              Affiche vitrine
            </StockButton>
          )}
          {canWrite && (
            <StockButton size="lg" icon={<Icon name="tag" size={16} decorative />} onClick={onCreatePromo}>
              Créer une promo
            </StockButton>
          )}
        </>
      );
    case "date-courte": {
      const blocker = antiGaspi ? flashAlertBlocker(antiGaspi, now) : "Chargement…";
      return (
        <>
          {canWrite && (
            <StockButton tone="cream" size="lg" icon={<MerchantStockIcon name="send" size={16} />} onClick={onSendFlashAlert} disabled={blocker !== null || isSendingFlashAlert} aria-busy={isSendingFlashAlert} title={blocker ?? "Notifie vos clients abonnés (une fois par 24 h)"}>
              {isSendingFlashAlert ? "Envoi…" : "Diffuser à tous"}
            </StockButton>
          )}
          {canWrite && (
            <StockButton size="lg" icon={<Icon name="zap" size={16} decorative />} onClick={onSignalShortDate}>
              Nouvelle alerte
            </StockButton>
          )}
        </>
      );
    }
    case "nouveautes":
      return (
        <>
          {canWrite && (
            <StockButton tone="cream" size="lg" icon={<MerchantStockIcon name="plus-square" size={16} />} onClick={onAddProduct}>
              Nouvel arrivage
            </StockButton>
          )}
          <StockButton size="lg" icon={<MerchantStockIcon name="send" size={16} />} disabled aria-disabled title={soon}>
            Diffuser{antiGaspi ? ` (${plural(antiGaspi.followerCount, "client")})` : ""}
            <span className="sr-only"> — {soon}</span>
          </StockButton>
        </>
      );
    default:
      return (
        <>
          <StockButton tone="cream" size="lg" icon={<MerchantStockIcon name="barcode" size={16} />} disabled title={`Scanner — ${soon}`}>
            Scanner
            <span className="sr-only"> — {soon}</span>
          </StockButton>
          {canWrite && (
            <StockButton size="lg" icon={<Icon name="plus" size={16} decorative />} onClick={onAddProduct}>
              Ajouter un produit
            </StockButton>
          )}
        </>
      );
  }
}

/** The 6 Stocks chips (also shown on top of the fiche produit). */
export function StockTabs({ activeFilter, counts, getFilterHref, withRule = true }: { activeFilter: StockFilter | null; counts: StockFilterCounts; getFilterHref: (filter: StockFilter) => string; withRule?: boolean }) {
  return (
    <nav aria-label="Vues du stock" className={withRule ? "border-b border-(--merchant-line,var(--border)) pb-4" : ""}>
      <ul className="flex gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible md:pb-0 xl:flex-nowrap xl:justify-between">
        {FILTERS.map((filter) => {
          const isActive = filter === activeFilter;
          return (
            <li key={filter} className="shrink-0 xl:min-w-0 xl:flex-auto">
              <Link
                href={getFilterHref(filter)}
                aria-current={isActive ? "page" : undefined}
                className={`flex h-[38px] items-center justify-center gap-2 border px-3 text-[14px] font-medium 2xl:px-4 2xl:text-[15px] whitespace-nowrap ${
                  isActive ? "border-foreground-strong bg-foreground-strong text-white" : "border-(--merchant-card-line,var(--border)) bg-catalog-chip text-(--merchant-ink,var(--foreground-strong)) hover:bg-catalog-chip-hover"
                }`}
              >
                <MerchantStockIcon name={TAB_ICONS[filter]} size={15} />
                {STOCK_FILTER_CONFIG[filter].label}
                <span className={`min-w-7 rounded-full px-2 py-0.5 text-center text-xs font-semibold ${isActive ? "bg-foreground text-white" : "bg-(--merchant-count,var(--catalog-chip-hover)) text-(--merchant-ink,var(--foreground-strong))"}`}>{counts[filter]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function MerchantStocksTemplate(props: MerchantStocksTemplateProps) {
  const {
    items,
    totalCount,
    counts,
    summary,
    activeFilter,
    getFilterHref,
    searchValue,
    onSearchChange,
    onOpenFilters,
    activePanelFilterCount,
    activeAisleLabel,
    onClearAisle,
    isLoading,
    isError,
    onRetry,
    hasMore,
    isLoadingMore,
    isLoadMoreError,
    onLoadMore,
    antiGaspi,
    promoConfigurator,
    shopStatus,
    now,
  } = props;
  const config = STOCK_FILTER_CONFIG[activeFilter];
  const pill = titlePill(activeFilter, shopStatus, antiGaspi);
  const hasPanelFilters = activePanelFilterCount > 0;

  return (
    <div className="flex flex-col gap-4 px-4 py-6 pb-24 md:px-6 md:pb-12 xl:px-0">
      <MerchantPageHeader title={config.pageTitle} backHref={null} hideTitle>
        <SearchInput
          id="merchant-stock-search"
          variant="merchant-header"
          defaultValue={searchValue}
          onDebouncedChange={onSearchChange}
          label={config.searchPlaceholder.replace("…", "")}
          placeholder={config.searchPlaceholder}
          className="min-w-0 flex-1 md:max-w-[468px]"
        />
        <button
          type="button"
          onClick={onOpenFilters}
          aria-label={hasPanelFilters ? `Filtres de l'inventaire (${activePanelFilterCount} actifs)` : "Filtres de l'inventaire"}
          aria-haspopup="dialog"
          className="relative flex h-[46px] w-[46px] shrink-0 items-center justify-center border border-(--merchant-line,var(--border)) bg-auth-input-tint text-foreground-strong hover:bg-catalog-chip"
        >
          <Icon name="sliders" size={18} decorative />
          {hasPanelFilters && <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-catalog-danger px-1 text-[10px] font-bold text-white">{activePanelFilterCount}</span>}
        </button>
      </MerchantPageHeader>

      {/* Title + actions */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className={`font-heading text-[28px] leading-10 font-semibold lg:text-[34px] ${STOCK_COLORS.ink}`}>{config.pageTitle}</h2>
            {pill && <MerchantHeaderPill {...pill} />}
          </div>
          <p className="mt-1 text-[15px] leading-5 text-catalog-text-secondary">
            <Subtitle filter={activeFilter} counts={counts} summary={summary} antiGaspi={antiGaspi} />
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <HeaderActions {...props} />
        </div>
      </div>

      {activeFilter === "actifs" && summary && (
        <div className="grid gap-4 sm:grid-cols-3">
          <KpiCard label="Total produits" value={summary.productCount} hint={plural(summary.activeAisleCount, "rayon actif", "rayons actifs")} />
          <KpiCard label="Valeur stock" value={formatStockValue(summary.stockValue)} hint="Prix de vente × unités en rayon" />
          <KpiCard
            label="Alertes"
            tone="alert"
            href={getFilterHref("stock-bas")}
            value={
              <>
                {summary.restockCount}
                <MerchantStockIcon name="alert-triangle" size={22} />
              </>
            }
            hint="À réapprovisionner"
          />
        </div>
      )}

      <StockTabs activeFilter={activeFilter} counts={counts} getFilterHref={getFilterHref} />

      {activeFilter === "promo" && promoConfigurator}

      {/* Aisle filter bar */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {activeAisleLabel && (
          <button type="button" onClick={onClearAisle} className="inline-flex h-[30px] items-center gap-1.5 border border-catalog-line-strong bg-catalog-badge-cream px-3 text-[13px] font-semibold text-foreground-strong" aria-label={`Retirer le filtre rayon ${activeAisleLabel}`}>
            Rayon : {activeAisleLabel}
            <Icon name="close" size={12} decorative />
          </button>
        )}
        <button type="button" onClick={onOpenFilters} aria-haspopup="dialog" className="inline-flex h-[30px] items-center gap-2 border border-catalog-line-strong bg-surface px-4 text-[13px] font-semibold text-foreground-strong hover:bg-catalog-chip">
          <MerchantStockIcon name="layers" size={14} />
          Filtrer par catégorie
        </button>
      </div>

      <AsyncSection
        isLoading={isLoading}
        isError={isError}
        isEmpty={items.length === 0}
        onRetry={onRetry}
        skeleton={
          <div className="flex flex-col gap-1 border border-(--merchant-line,var(--border)) bg-surface p-4" aria-busy>
            {SKELETON_KEYS.map((key) => (
              <Skeleton key={key} width="100%" height={72} radius="md" />
            ))}
          </div>
        }
      >
        {items.length === 0 ? (
          <EmptyState
            icon="archive"
            title={searchValue.trim() || hasPanelFilters ? "Aucun produit ne correspond à ces critères." : "Aucun produit dans cette vue pour le moment."}
            description={searchValue.trim() || hasPanelFilters ? "Modifiez la recherche ou réinitialisez les filtres de l'inventaire." : undefined}
          />
        ) : (
          <>
            <MerchantStockTable items={items} filter={activeFilter} now={now} canWrite={props.canWrite} onAdjust={props.onAdjust} onRestock={props.onRestock} onOpenOptions={props.onOpenOptions} onShare={props.onShare} />
            <InfiniteLoadMore
              displayedCount={items.length}
              totalCount={totalCount}
              hasMore={hasMore}
              isLoading={isLoadingMore}
              isError={isLoadMoreError}
              onLoadMore={onLoadMore}
              summaryLabel={`${items.length} produit${items.length > 1 ? "s" : ""} affiché${items.length > 1 ? "s" : ""} sur ${totalCount}.`}
              loadMoreLabel="Afficher plus de produits"
            />
          </>
        )}
      </AsyncSection>
    </div>
  );
}
