"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { buildOrdersHref, countActiveOrderListFilters, DEFAULT_ORDER_LIST_FILTERS, type OrderFilter, type OrderFilterCounts, type OrderListFilters } from "@/src/domain/merchant-orders";
import { useMerchantOrdersPaged, useMerchantStats } from "@/src/hooks/useMerchantOrders";
import { routes } from "@/src/lib/routing/routes";

import { MerchantOrderFiltersDialog } from "./MerchantOrderFiltersDialog";
import { MerchantOrdersTemplate } from "./MerchantOrdersTemplate";

export interface MerchantOrdersViewProps {
  activeFilter: OrderFilter;
  /** The filters panel's state, from the URL. */
  filters: OrderListFilters;
}

const NO_COUNTS: OrderFilterCounts = { toutes: 0, "a-preparer": 0, pret: 0, termine: 0 };
const PAGE_SIZE = 10;

/**
 * Thin container: one numbered page of the active tab at a time (apps/api
 * filters, searches and pages — a shop's history only grows), tab counts
 * from the shop-wide stats, the filters panel kept in the URL.
 */
export function MerchantOrdersView({ activeFilter, filters }: MerchantOrdersViewProps) {
  const router = useRouter();
  // Real wall-clock time, frozen for the render (same pattern as the checkout's `now` prop).
  const [now] = useState(() => new Date());
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [isFiltersOpen, setFiltersOpen] = useState(false);
  const list = useMerchantOrdersPaged(activeFilter, search, filters, page, PAGE_SIZE);
  const { stats, refetch: refetchStats } = useMerchantStats();

  return (
    <>
      <MerchantOrdersTemplate
        orders={list.orders}
        totalCount={list.totalCount}
        counts={stats?.orderCounts ?? NO_COUNTS}
        activeFilter={activeFilter}
        getFilterHref={(filter) => buildOrdersHref(routes.commercant.orders, filter, filters)}
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        onOpenFilters={() => setFiltersOpen(true)}
        activeFilterCount={countActiveOrderListFilters(filters)}
        clearFiltersHref={buildOrdersHref(routes.commercant.orders, activeFilter, DEFAULT_ORDER_LIST_FILTERS)}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        now={now}
        isLoading={list.isLoading}
        isError={list.isError}
        onRetry={() => {
          list.refetch();
          refetchStats();
        }}
      />
      <MerchantOrderFiltersDialog
        open={isFiltersOpen}
        onClose={() => setFiltersOpen(false)}
        value={filters}
        slotCounts={list.slotCounts}
        onApply={(next) => {
          setFiltersOpen(false);
          router.push(buildOrdersHref(routes.commercant.orders, activeFilter, next));
        }}
      />
    </>
  );
}
