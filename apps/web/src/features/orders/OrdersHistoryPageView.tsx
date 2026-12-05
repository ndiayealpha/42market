"use client";

import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { OrderHistoryRow } from "@/src/features/profile/OrderHistoryRow";
import { LoadMore } from "@/src/features/catalog/LoadMore";
import { useOrderHistoryPages } from "@/src/hooks/useOrderHistory";

export interface OrdersHistoryPageViewProps {
  userId: string;
}

function OrdersHistorySkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton height={64} radius="xl" />
      <Skeleton height={64} radius="xl" />
      <Skeleton height={64} radius="xl" />
    </div>
  );
}

/** The full order history — `routes.main.orders`, linked from the Profile page's "Voir toutes mes commandes" (previously a dead link, see compte-rendu). Reuses `OrderHistoryRow` as-is; paged by apps/api. */
export function OrdersHistoryPageView({ userId }: OrdersHistoryPageViewProps) {
  const { entries, totalCount, isLoading, isError, hasMore, isLoadingMore, loadMore } = useOrderHistoryPages(userId);
  const isEmpty = !isLoading && !isError && entries.length === 0;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-1 font-heading text-2xl font-bold text-foreground-strong">Mes commandes</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        {totalCount} commande{totalCount > 1 ? "s" : ""}
      </p>

      <AsyncSection isLoading={isLoading} isError={isError} isEmpty={isEmpty} skeleton={<OrdersHistorySkeleton />}>
        {isEmpty ? (
          <p className="rounded-xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
            Aucune commande pour l&apos;instant.
          </p>
        ) : (
          <>
            <ul className="flex flex-col gap-2">
              {entries.map((entry) => (
                <OrderHistoryRow key={entry.id} entry={entry} />
              ))}
            </ul>
            <LoadMore
              displayedCount={entries.length}
              totalCount={totalCount}
              hasMore={hasMore}
              isLoading={isLoadingMore}
              isError={false}
              onLoadMore={loadMore}
              summaryLabel={`${entries.length} commande${entries.length > 1 ? "s" : ""} affichée${entries.length > 1 ? "s" : ""} sur ${totalCount}.`}
              loadMoreLabel="Voir les commandes plus anciennes"
            />
          </>
        )}
      </AsyncSection>
    </div>
  );
}
