import { computeOrderTotal, countOrdersByFilter, type MerchantOrder } from "./merchant-orders";

export interface OrdersSummary {
  aPreparer: number;
  pret: number;
  termine: number;
  total: number;
}

/** Real counts from the same filter predicates as the Commandes screen (`countOrdersByFilter`) — never a hardcoded figure. */
export function summarizeOrders(orders: MerchantOrder[]): OrdersSummary {
  const counts = countOrdersByFilter(orders);
  return { aPreparer: counts["a-preparer"], pret: counts.pret, termine: counts.termine, total: counts.toutes };
}

export interface RevenueSummary {
  totalRevenue: number;
  completedOrderCount: number;
  averageBasket: number;
  /** vs the same calendar day yesterday — `null` when yesterday had no revenue to compare against (never a divide-by-zero / fabricated figure). */
  changePercent: number | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function toDateKey(iso: string): string {
  return iso.slice(0, 10);
}

/** "Chiffre d'affaires du jour" — sum of `computeOrderTotal` over "terminée" orders received on `now`'s calendar day, with a real day-over-day trend (never a hardcoded total or percentage, same rule as `computePotentialRevenueSaved` on the Stocks screen). */
export function summarizeRevenue(orders: MerchantOrder[], now: Date): RevenueSummary {
  const completed = orders.filter((order) => order.status === "termine");
  const todayKey = toDateKey(now.toISOString());
  const yesterdayKey = toDateKey(new Date(now.getTime() - DAY_MS).toISOString());

  const todayOrders = completed.filter((order) => toDateKey(order.receivedAtIso) === todayKey);
  const yesterdayOrders = completed.filter((order) => toDateKey(order.receivedAtIso) === yesterdayKey);

  const totalRevenue = todayOrders.reduce((total, order) => total + computeOrderTotal(order), 0);
  const yesterdayRevenue = yesterdayOrders.reduce((total, order) => total + computeOrderTotal(order), 0);
  const completedOrderCount = todayOrders.length;
  const changePercent = yesterdayRevenue === 0 ? null : Math.round(((totalRevenue - yesterdayRevenue) / yesterdayRevenue) * 100);

  return {
    totalRevenue,
    completedOrderCount,
    averageBasket: completedOrderCount === 0 ? 0 : totalRevenue / completedOrderCount,
    changePercent,
  };
}
