import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { FilterChip } from "@/src/components/atoms/FilterChip/FilterChip";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { Container } from "@/src/components/layout/Container/Container";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { EmptyState } from "@/src/components/molecules/EmptyState/EmptyState";
import { STOCK_FILTER_CONFIG, type MerchantStockItem, type StockFilter, type StockFilterCounts } from "@/src/domain/merchant-stock";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { MerchantPageHeader } from "./MerchantPageHeader";
import { MerchantStockCard } from "./MerchantStockCard";

export interface MerchantStocksTemplateProps {
  items: MerchantStockItem[];
  counts: StockFilterCounts;
  activeFilter: StockFilter;
  getFilterHref: (filter: StockFilter) => string;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onToggleActive: (id: string, isActive: boolean) => void;
  onAdjustStock: (id: string, stockQuantity: number) => void;
  onRestock: (id: string, addedQuantity: number) => void;
  onQuickFlashSale: (id: string) => void;
  onStub: (message: string) => void;
  onDiffuseFlashSale: () => void;
  onCheckDeliveries: () => void;
}

const SKELETON_KEYS = ["skeleton-1", "skeleton-2", "skeleton-3", "skeleton-4"];
const FILTERS = Object.keys(STOCK_FILTER_CONFIG) as StockFilter[];

/** Date-courte's "CA potentiel sauvé" banner — real arithmetic from the visible items (sum of `(compareAtPrice - price) * stockQuantity`), never a hardcoded figure. */
function computePotentialRevenueSaved(items: MerchantStockItem[]): number {
  return items.reduce((total, item) => {
    if (item.compareAtPrice == null) return total;
    return total + (item.compareAtPrice - item.price) * item.stockQuantity;
  }, 0);
}

export function MerchantStocksTemplate({
  items,
  counts,
  activeFilter,
  getFilterHref,
  isLoading,
  isError,
  onRetry,
  onToggleActive,
  onAdjustStock,
  onRestock,
  onQuickFlashSale,
  onStub,
  onDiffuseFlashSale,
  onCheckDeliveries,
}: MerchantStocksTemplateProps) {
  const potentialSaved = activeFilter === "date-courte" ? computePotentialRevenueSaved(items) : 0;

  return (
    <Container className="flex flex-col gap-4 py-2">
      <MerchantPageHeader title={STOCK_FILTER_CONFIG[activeFilter].pageTitle} backHref={routes.commercant.root} />

      <div className="flex gap-2 overflow-x-auto px-1 pb-1 md:flex-wrap md:overflow-visible">
        {FILTERS.map((filter) => (
          <FilterChip key={filter} href={getFilterHref(filter)} label={`${STOCK_FILTER_CONFIG[filter].label} (${counts[filter]})`} isActive={filter === activeFilter} />
        ))}
      </div>

      {activeFilter === "date-courte" && (
        <Card variant="elevated" className="flex flex-col gap-2 !bg-catalog-badge-cream">
          <p className="flex items-center gap-2 text-sm font-bold text-foreground-strong">
            <Icon name="zap" size={16} decorative />
            CA potentiel sauvé : +{formatPrice(potentialSaved)}
          </p>
          <p className="text-xs text-muted-foreground">340 clients (rayon 10 km) alertables en 1 clic</p>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-success">
              <span aria-hidden className="h-2 w-2 rounded-full bg-success" />
              Vente flash quartier active
            </span>
            <Button variant="primary-md" icon={<Icon name="share" size={14} decorative />} onClick={onDiffuseFlashSale}>
              Diffuser à tous
            </Button>
          </div>
        </Card>
      )}

      {activeFilter === "rupture" && (
        <Card variant="elevated" className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground-strong">
            <Icon name="truck" size={18} decorative />
            Arrivage du matin ? Réactivez tous les stocks après livraison
          </p>
          <Button variant="primary-md" onClick={onCheckDeliveries}>
            Vérifier les réceptions
          </Button>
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
          <EmptyState icon="archive" title="Aucun produit dans ce filtre pour le moment." />
        ) : (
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
                onStub={onStub}
              />
            ))}
          </div>
        )}
      </AsyncSection>
    </Container>
  );
}
