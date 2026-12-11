import { describe, expect, it } from "vitest";

import { formatRevenueChange, formatStoreLocation, formatUnitsSold, toOrdersSummary, toRevenueSummary } from "./merchant-dashboard";

const STATS = {
  orderCounts: { toutes: 12, "a-preparer": 3, pret: 2, termine: 7 },
  toAcceptCount: 1,
  revenue: { today: 48.5, completedToday: 4, averageBasket: 12.13, yesterday: 40, changePercent: 21 },
};

describe("merchant dashboard summaries", () => {
  it("maps the API's chip counts onto the dashboard tiles", () => {
    expect(toOrdersSummary(STATS)).toEqual({ toAccept: 1, aPreparer: 3, pret: 2, termine: 7, total: 12 });
  });

  it("maps today's revenue, keeping a missing trend as null", () => {
    expect(toRevenueSummary(STATS)).toEqual({ totalRevenue: 48.5, completedOrderCount: 4, averageBasket: 12.13, changePercent: 21 });
    expect(toRevenueSummary({ revenue: { ...STATS.revenue, yesterday: 0, changePercent: null } }).changePercent).toBeNull();
  });
});

describe("dashboard labels", () => {
  it("signs the revenue trend, and hides it when there is nothing to compare", () => {
    expect(formatRevenueChange(14)).toBe("+14% vs hier");
    expect(formatRevenueChange(-8)).toBe("−8% vs hier");
    expect(formatRevenueChange(0)).toBe("0% vs hier");
    expect(formatRevenueChange(null)).toBeNull();
  });

  it("agrees « vendu » with the count", () => {
    expect(formatUnitsSold(1)).toBe("1 vendu");
    expect(formatUnitsSold(24)).toBe("24 vendus");
  });

  it("drops empty parts of the location line", () => {
    expect(formatStoreLocation({ postalCode: "42000", country: "France" })).toBe("42000, France");
    expect(formatStoreLocation({ postalCode: "", country: "France" })).toBe("France");
  });
});
