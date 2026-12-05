"use client";

import { useState } from "react";

import type { OrderFilter, OrderFilterCounts } from "@/src/domain/merchant-orders";
import { useMerchantOrdersPage, useMerchantStats } from "@/src/hooks/useMerchantOrders";
import { routes } from "@/src/lib/routing/routes";

import { MerchantOrdersTemplate } from "./MerchantOrdersTemplate";

export interface MerchantOrdersViewProps {
  activeFilter: OrderFilter;
}

const NO_COUNTS: OrderFilterCounts = { toutes: 0, "a-preparer": 0, pret: 0, termine: 0 };

/**
 * Thin container: one page of the active chip at a time (apps/api filters,
 * searches and pages — a shop's history only grows), chip counts from the
 * shop-wide stats, handed to the pure `MerchantOrdersTemplate`.
 */
export function MerchantOrdersView({ activeFilter }: MerchantOrdersViewProps) {
  // Real wall-clock time, frozen for the render (same pattern as the checkout's `now` prop).
  const [now] = useState(() => new Date());
  const [search, setSearch] = useState("");
  const page = useMerchantOrdersPage(activeFilter, search);
  const { stats, refetch: refetchStats } = useMerchantStats();

  function getFilterHref(filter: OrderFilter): string {
    return `${routes.commercant.orders}?filtre=${filter}`;
  }

  return (
    <MerchantOrdersTemplate
      orders={page.orders}
      totalCount={page.totalCount}
      counts={stats?.orderCounts ?? NO_COUNTS}
      activeFilter={activeFilter}
      getFilterHref={getFilterHref}
      searchValue={search}
      onSearchChange={setSearch}
      now={now}
      isLoading={page.isLoading}
      isError={page.isError}
      onRetry={() => {
        page.refetch();
        refetchStats();
      }}
      hasMore={page.hasMore}
      isLoadingMore={page.isLoadingMore}
      onLoadMore={page.loadMore}
    />
  );
}
