import { FilterChip } from "@/src/components/atoms/FilterChip/FilterChip";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { Container } from "@/src/components/layout/Container/Container";
import { EmptyState } from "@/src/components/molecules/EmptyState/EmptyState";
import { SearchInput } from "@/src/components/molecules/SearchInput/SearchInput";
import { LoadMore } from "@/src/features/catalog/LoadMore";
import { ORDER_FILTER_CONFIG, type MerchantOrder, type OrderFilter, type OrderFilterCounts } from "@/src/domain/merchant-orders";

import { MerchantOrderCard } from "./MerchantOrderCard";
import { MerchantPageHeader } from "./MerchantPageHeader";

export interface MerchantOrdersTemplateProps {
  /** The pages loaded so far. */
  orders: MerchantOrder[];
  /** Every order matching the chip and the search. */
  totalCount: number;
  counts: OrderFilterCounts;
  activeFilter: OrderFilter;
  getFilterHref: (filter: OrderFilter) => string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  now: Date;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
}

const SKELETON_KEYS = ["skeleton-1", "skeleton-2", "skeleton-3"];
const FILTERS = Object.keys(ORDER_FILTER_CONFIG) as OrderFilter[];

export function MerchantOrdersTemplate({
  orders,
  totalCount,
  counts,
  activeFilter,
  getFilterHref,
  searchValue,
  onSearchChange,
  now,
  isLoading,
  isError,
  onRetry,
  hasMore,
  isLoadingMore,
  onLoadMore,
}: MerchantOrdersTemplateProps) {
  return (
    <Container className="flex flex-col gap-4 py-2">
      <MerchantPageHeader title={ORDER_FILTER_CONFIG[activeFilter].pageTitle} backHref={null} />

      <SearchInput defaultValue={searchValue} onDebouncedChange={onSearchChange} label="Rechercher une commande, client, n°…" placeholder="Rechercher une commande, client, n°…" />

      <div className="flex gap-2 overflow-x-auto px-1 pb-1 md:flex-wrap md:overflow-visible">
        {FILTERS.map((filter) => (
          <FilterChip key={filter} href={getFilterHref(filter)} label={`${ORDER_FILTER_CONFIG[filter].label} (${counts[filter]})`} isActive={filter === activeFilter} />
        ))}
      </div>

      <AsyncSection
        isLoading={isLoading}
        isError={isError}
        isEmpty={orders.length === 0}
        onRetry={onRetry}
        skeleton={
          <div className="flex flex-col gap-3">
            {SKELETON_KEYS.map((key) => (
              <Skeleton key={key} width="100%" height={140} radius="xl" />
            ))}
          </div>
        }
      >
        {orders.length === 0 ? (
          <EmptyState icon="archive" title="Aucune commande dans ce filtre pour le moment." />
        ) : (
          <>
            <div className="flex flex-col gap-3 md:grid md:grid-cols-2 md:gap-4 xl:grid-cols-3">
              {orders.map((order) => (
                <MerchantOrderCard key={order.id} order={order} now={now} />
              ))}
            </div>
            <LoadMore
              displayedCount={orders.length}
              totalCount={totalCount}
              hasMore={hasMore}
              isLoading={isLoadingMore}
              isError={false}
              onLoadMore={onLoadMore}
              summaryLabel={`${orders.length} commande${orders.length > 1 ? "s" : ""} affichée${orders.length > 1 ? "s" : ""} sur ${totalCount}.`}
              loadMoreLabel="Afficher plus de commandes"
            />
          </>
        )}
      </AsyncSection>
    </Container>
  );
}
