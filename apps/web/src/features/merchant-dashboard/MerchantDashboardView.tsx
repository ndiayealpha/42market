"use client";

import { useState } from "react";

import { toOrdersSummary, toRevenueSummary } from "@/src/domain/merchant-dashboard";
import { useMerchantAntiGaspiSummary, useMerchantReviewsSummary, useMerchantTopProducts } from "@/src/hooks/useMerchantDashboard";
import { MerchantAlertSettingsCard } from "@/src/features/merchant-space/MerchantAlertSettingsCard";
import { MerchantReadinessCard } from "@/src/features/merchant-space/MerchantReadinessCard";
import { useMerchantOrdersPage, useMerchantStats } from "@/src/hooks/useMerchantOrders";
import { useMerchantProfile } from "@/src/hooks/useMerchantProfile";
import { useMerchantStockPage } from "@/src/hooks/useMerchantStock";

import { MerchantDashboardTemplate } from "./MerchantDashboardTemplate";

/** Figma shows two low-stock rows; the chip carries the shop-wide count and the button opens the full list. */
const LOW_STOCK_ITEMS_LIMIT = 2;

const NO_STATS = {
  orderCounts: { toutes: 0, "a-preparer": 0, pret: 0, termine: 0 },
  toAcceptCount: 0,
  revenue: { today: 0, completedToday: 0, averageBasket: 0, yesterday: 0, changePercent: null },
};

/**
 * Thin container: the shop-wide figures come from apps/api's stats (never
 * recomputed from a page of orders — same query as the sidebar badge), the
 * low-stock list from the stock query (same filter as Stocks › Stock bas),
 * the "next ready order" from a one-row page of the "prêt" chip. Top
 * products, rating and anti-gaspi figures load on their own: a failure
 * there only blanks that card, never the whole dashboard.
 */
export function MerchantDashboardView({ userId, canManageShop }: { userId: string; canManageShop: boolean }) {
  // Real wall-clock time, frozen for the render (same pattern as the checkout's `now` prop).
  const [now] = useState(() => new Date());
  const { stats, isLoading: statsLoading, isError: statsError, refetch: refetchStats } = useMerchantStats();
  const nextReady = useMerchantOrdersPage("pret", "", { limit: 1 });
  const lowStock = useMerchantStockPage("stock-bas", "", { limit: LOW_STOCK_ITEMS_LIMIT });
  const { profile, isLoading: profileLoading, isError: profileError, refetch: refetchProfile } = useMerchantProfile();
  const top = useMerchantTopProducts();
  const reviews = useMerchantReviewsSummary();
  const { summary: antiGaspi, isLoading: antiGaspiLoading, isError: antiGaspiError, refetch: refetchAntiGaspi } = useMerchantAntiGaspiSummary();

  function handleRetry() {
    refetchStats();
    nextReady.refetch();
    lowStock.refetch();
    refetchProfile();
    top.refetch();
    reviews.refetch();
    refetchAntiGaspi();
  }

  return (
    <MerchantDashboardTemplate
      profile={profile}
      ordersSummary={toOrdersSummary(stats ?? NO_STATS)}
      lowStockCount={stats?.lowStockCount ?? lowStock.totalCount}
      revenue={toRevenueSummary(stats ?? NO_STATS)}
      alertItems={lowStock.items}
      nextReadyOrderId={nextReady.orders[0]?.id ?? null}
      topProducts={{ data: top.topProducts, isLoading: top.isLoading, isError: top.isError }}
      reviews={{ data: reviews.reviews, isLoading: reviews.isLoading, isError: reviews.isError }}
      antiGaspi={{ data: antiGaspi, isLoading: antiGaspiLoading, isError: antiGaspiError }}
      now={now}
      isLoading={statsLoading || lowStock.isLoading || profileLoading}
      isError={statsError || nextReady.isError || lowStock.isError || profileError}
      onRetry={handleRetry}
      alertSettings={<MerchantAlertSettingsCard userId={userId} />}
      readinessCard={<MerchantReadinessCard canManage={canManageShop} />}
    />
  );
}
