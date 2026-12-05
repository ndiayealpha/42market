import { describe, expect, it } from "vitest";

import { toOrdersSummary, toRevenueSummary } from "./merchant-dashboard";

const STATS = {
  orderCounts: { toutes: 12, "a-preparer": 3, pret: 2, termine: 7 },
  revenue: { today: 48.5, completedToday: 4, averageBasket: 12.13, yesterday: 40, changePercent: 21 },
};

describe("merchant dashboard summaries", () => {
  it("maps the API's chip counts onto the dashboard tiles", () => {
    expect(toOrdersSummary(STATS)).toEqual({ aPreparer: 3, pret: 2, termine: 7, total: 12 });
  });

  it("maps today's revenue, keeping a missing trend as null", () => {
    expect(toRevenueSummary(STATS)).toEqual({ totalRevenue: 48.5, completedOrderCount: 4, averageBasket: 12.13, changePercent: 21 });
    expect(toRevenueSummary({ revenue: { ...STATS.revenue, yesterday: 0, changePercent: null } }).changePercent).toBeNull();
  });
});
