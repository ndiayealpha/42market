"use client";

import { useState } from "react";

import { toOrdersSummary, toRevenueSummary } from "@/src/domain/merchant-dashboard";
import { useMerchantOrdersPage, useMerchantStats } from "@/src/hooks/useMerchantOrders";
import { useMerchantProfile } from "@/src/hooks/useMerchantProfile";
import { useMerchantStockPage } from "@/src/hooks/useMerchantStock";

import { MerchantDashboardTemplate } from "./MerchantDashboardTemplate";

const LOW_STOCK_ITEMS_LIMIT = 4;

const NO_STATS = {
  orderCounts: { toutes: 0, "a-preparer": 0, pret: 0, termine: 0 },
  revenue: { today: 0, completedToday: 0, averageBasket: 0, yesterday: 0, changePercent: null },
};

/**
 * Thin container: the shop-wide figures come from apps/api's stats (never
 * recomputed from a page of orders), the low-stock list from the stock
 * query, the "next ready order" from a one-row page of the "prêt" chip.
 */
export function MerchantDashboardView() {
  // Real wall-clock time, frozen for the render (same pattern as the checkout's `now` prop).
  const [now] = useState(() => new Date());
  const { stats, isLoading: statsLoading, isError: statsError, refetch: refetchStats } = useMerchantStats();
  const nextReady = useMerchantOrdersPage("pret", "", { limit: 1 });
  // Only the first few "stock bas" items are shown; the count is the shop-wide one.
  const lowStock = useMerchantStockPage("stock-bas", "", { limit: LOW_STOCK_ITEMS_LIMIT });
  const { profile, isLoading: profileLoading, isError: profileError, refetch: refetchProfile } = useMerchantProfile();


  function handleRetry() {
    refetchStats();
    nextReady.refetch();
    lowStock.refetch();
    refetchProfile();
  }

  return (
    <MerchantDashboardTemplate
      profile={profile}
      ordersSummary={toOrdersSummary(stats ?? NO_STATS)}
      lowStockCount={stats?.lowStockCount ?? lowStock.totalCount}
      revenue={toRevenueSummary(stats ?? NO_STATS)}
      alertItems={lowStock.items}
      nextReadyOrderId={nextReady.orders[0]?.id ?? null}
      now={now}
      isLoading={statsLoading || lowStock.isLoading || profileLoading}
      isError={statsError || nextReady.isError || lowStock.isError || profileError}
      onRetry={handleRetry}
    />
  );
}
