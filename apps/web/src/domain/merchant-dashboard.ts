import type { MerchantStatsResponse } from "@42markets/contracts";

import type { Media } from "@/src/domain/store-merchandising";

export interface OrdersSummary {
  /** New orders waiting for the shop's acceptance (part of `aPreparer`). */
  toAccept: number;
  aPreparer: number;
  pret: number;
  termine: number;
  total: number;
}

/** The Commandes chips' counts, as apps/api computed them over every order of the shop. */
export function toOrdersSummary(stats: Pick<MerchantStatsResponse, "orderCounts" | "toAcceptCount">): OrdersSummary {
  const counts = stats.orderCounts;
  return { toAccept: stats.toAcceptCount, aPreparer: counts["a-preparer"], pret: counts.pret, termine: counts.termine, total: counts.toutes };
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

/** One "Top produits" card: units sold over the API's rolling window (cancelled orders and missing items excluded). */
export interface MerchantTopProduct {
  rank: number;
  productId: string;
  name: string;
  packagingLabel: string;
  image: Media;
  unitsSold: number;
}

/** The reviews list's aggregate header, reused by the dashboard's "Consulter les avis" action. */
export interface MerchantReviewsSummary {
  rating: number;
  reviewCount: number;
  unansweredCount: number;
}

/** "24 vendus" / "1 vendu". */
export function formatUnitsSold(units: number): string {
  return `${units} vendu${units > 1 ? "s" : ""}`;
}

/** "+14% vs hier" / "-8% vs hier" — `null` when there is nothing to compare (no revenue yesterday). */
export function formatRevenueChange(changePercent: number | null): string | null {
  if (changePercent === null) return null;
  return `${changePercent > 0 ? "+" : changePercent < 0 ? "−" : ""}${Math.abs(changePercent)}% vs hier`;
}

/** "42100, France" — the greeting's location line, without empty parts. */
export function formatStoreLocation(address: { postalCode: string; country: string }): string {
  return [address.postalCode, address.country].filter(Boolean).join(", ");
}
