import { Button } from "@/src/components/atoms/Button/Button";
import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import { Card } from "@/src/components/atoms/Card/Card";
import { FilterChip } from "@/src/components/atoms/FilterChip/FilterChip";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { Container } from "@/src/components/layout/Container/Container";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { EmptyState } from "@/src/components/molecules/EmptyState/EmptyState";
import { SearchInput } from "@/src/components/molecules/SearchInput/SearchInput";
import { InfiniteLoadMore } from "@/src/features/catalog/InfiniteLoadMore";
import type { MerchantAntiGaspiSummaryDto } from "@42markets/contracts";

import { STOCK_FILTER_CONFIG, type MerchantStockItem, type StockFilter, type StockFilterCounts } from "@/src/domain/merchant-stock";
import { formatPrice, formatTime } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { MerchantPageHeader } from "./MerchantPageHeader";
import { MerchantStockCard } from "./MerchantStockCard";

export interface MerchantStocksTemplateProps {
  /** The pages loaded so far. */
  items: MerchantStockItem[];
  /** Every product matching the chip and the search. */
  totalCount: number;
  counts: StockFilterCounts;
  activeFilter: StockFilter;
  getFilterHref: (filter: StockFilter) => string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  hasMore: boolean;
  isLoadingMore: boolean;
  isLoadMoreError: boolean;
  onLoadMore: () => void;
  onToggleActive: (id: string, isActive: boolean) => void;
  onAdjustStock: (id: string, stockQuantity: number) => void;
  onRestock: (id: string, addedQuantity: number) => void;
  onQuickFlashSale: (id: string) => void;
  /** "Date courte" banner — computed by apps/api over the whole catalog (null while loading). */
  antiGaspi: MerchantAntiGaspiSummaryDto | null;
  onSendFlashAlert: () => void;
  isSendingFlashAlert: boolean;
  now: Date;
}

const SKELETON_KEYS = ["skeleton-1", "skeleton-2", "skeleton-3", "skeleton-4"];
const FILTERS = Object.keys(STOCK_FILTER_CONFIG) as StockFilter[];

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count > 1 ? pluralForm : singular}`;
}

/** Why "Alerter mes clients" can't be used right now — null when it can. */
function flashAlertBlocker(summary: MerchantAntiGaspiSummaryDto, now: Date): string | null {
  if (summary.nextAlertAtIso && new Date(summary.nextAlertAtIso) > now) return `Clients déjà alertés : prochaine alerte possible à ${formatTime(summary.nextAlertAtIso)}.`;
  if (summary.followerCount === 0) return "Aucun client n'a encore votre épicerie en favori.";
  if (summary.onSaleCount === 0) return "Lancez d'abord une vente flash sur un produit ci-dessous.";
  return null;
}

export function MerchantStocksTemplate({
  items,
  totalCount,
  counts,
  activeFilter,
  getFilterHref,
  searchValue,
  onSearchChange,
  isLoading,
  isError,
  onRetry,
  hasMore,
  isLoadingMore,
  isLoadMoreError,
  onLoadMore,
  onToggleActive,
  onAdjustStock,
  onRestock,
  onQuickFlashSale,
  antiGaspi,
  onSendFlashAlert,
  isSendingFlashAlert,
  now,
}: MerchantStocksTemplateProps) {
  const alertBlocker = antiGaspi ? flashAlertBlocker(antiGaspi, now) : null;

  return (
    <Container className="flex flex-col gap-4 py-2">
      <MerchantPageHeader title={STOCK_FILTER_CONFIG[activeFilter].pageTitle} backHref={routes.commercant.root} />
      <ButtonLink href={routes.commercant.stockNew} variant="primary-md" icon={<Icon name="plus" size={16} decorative />} className="w-fit">
        Ajouter un produit
      </ButtonLink>

      <SearchInput defaultValue={searchValue} onDebouncedChange={onSearchChange} label="Rechercher un produit (nom, référence)" placeholder="Rechercher un produit (nom, référence)…" />

      <div className="flex gap-2 overflow-x-auto px-1 pb-1 md:flex-wrap md:overflow-visible">
        {FILTERS.map((filter) => (
          <FilterChip key={filter} href={getFilterHref(filter)} label={`${STOCK_FILTER_CONFIG[filter].label} (${counts[filter]})`} isActive={filter === activeFilter} />
        ))}
      </div>

      {activeFilter === "date-courte" && antiGaspi && (
        <Card variant="elevated" className="flex flex-col gap-2 !bg-catalog-badge-cream">
          <p className="flex items-center gap-2 text-sm font-bold text-foreground-strong">
            <Icon name="zap" size={16} decorative />
            CA potentiel sauvé : +{formatPrice(antiGaspi.potentialRevenue)}
          </p>
          <p className="text-xs text-muted-foreground">
            {plural(antiGaspi.shortDatedCount, "produit")} à date courte · {plural(antiGaspi.followerCount, "client")} {antiGaspi.followerCount > 1 ? "ont" : "a"} votre épicerie en favori
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`flex items-center gap-1.5 text-xs font-semibold ${antiGaspi.onSaleCount > 0 ? "text-success" : "text-muted-foreground"}`}>
              <span aria-hidden className={`h-2 w-2 rounded-full ${antiGaspi.onSaleCount > 0 ? "bg-success" : "bg-border"}`} />
              {antiGaspi.onSaleCount > 0 ? `${plural(antiGaspi.onSaleCount, "produit")} en vente flash` : "Aucune vente flash en cours"}
            </span>
            <Button
              variant="primary-md"
              icon={<Icon name="share" size={14} decorative />}
              onClick={onSendFlashAlert}
              disabled={alertBlocker !== null || isSendingFlashAlert}
              aria-busy={isSendingFlashAlert}
            >
              {isSendingFlashAlert ? "Envoi…" : "Alerter mes clients"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">{alertBlocker ?? "Une notification dans l'application, une fois par 24 h au plus."}</p>
        </Card>
      )}

      {activeFilter === "rupture" && (
        <Card variant="elevated" className="flex items-center gap-2">
          <Icon name="truck" size={18} decorative />
          <p className="text-sm font-semibold text-foreground-strong">Arrivage reçu ? Saisissez la quantité livrée sur chaque produit : il repasse en vente aussitôt.</p>
        </Card>
      )}

      <AsyncSection
        isLoading={isLoading}
        isError={isError}
        isEmpty={items.length === 0}
        onRetry={onRetry}
        skeleton={
          <div className="flex flex-col gap-3">
            {SKELETON_KEYS.map((key) => (
              <Skeleton key={key} width="100%" height={140} radius="xl" />
            ))}
          </div>
        }
      >
        {items.length === 0 ? (
          <EmptyState icon="archive" title={searchValue.trim() ? "Aucun produit ne correspond à cette recherche." : "Aucun produit dans ce filtre pour le moment."} />
        ) : (
          <>
          <div className="flex flex-col gap-3 md:grid md:grid-cols-2 md:gap-4 xl:grid-cols-3">
            {items.map((item) => (
              <MerchantStockCard
                key={item.id}
                item={item}
                filter={activeFilter}
                onToggleActive={onToggleActive}
                onAdjustStock={onAdjustStock}
                onRestock={onRestock}
                onQuickFlashSale={onQuickFlashSale}
              />
            ))}
          </div>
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
    </Container>
  );
}
