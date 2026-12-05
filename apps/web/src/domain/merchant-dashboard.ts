import type { MerchantStatsResponse } from "@42markets/contracts";

export interface OrdersSummary {
  aPreparer: number;
  pret: number;
  termine: number;
  total: number;
}

/** The Commandes chips' counts, as apps/api computed them over every order of the shop. */
export function toOrdersSummary(stats: Pick<MerchantStatsResponse, "orderCounts">): OrdersSummary {
  const counts = stats.orderCounts;
  return { aPreparer: counts["a-preparer"], pret: counts.pret, termine: counts.termine, total: counts.toutes };
}

export interface RevenueSummary {
  totalRevenue: number;
  completedOrderCount: number;
  averageBasket: number;
  /** vs yesterday — `null` when yesterday had no revenue to compare against (never a divide-by-zero / fabricated figure). */
  changePercent: number | null;
}

/** "Chiffre d'affaires du jour": orders handed over today (Paris), unavailable items excluded — computed by apps/api. */
export function toRevenueSummary(stats: Pick<MerchantStatsResponse, "revenue">): RevenueSummary {
  return {
    totalRevenue: stats.revenue.today,
    completedOrderCount: stats.revenue.completedToday,
    averageBasket: stats.revenue.averageBasket,
    changePercent: stats.revenue.changePercent,
  };
}
