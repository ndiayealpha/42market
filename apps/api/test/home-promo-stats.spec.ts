import { adminHomePromoStatsResponseSchema, HOME_PROMO_EVENTS_MAX, homePromoEventsRequestSchema } from "@42markets/contracts";
import { Prisma } from "@42markets/db";

import { HomePromoStatsService } from "../src/home-promos/home-promo-stats.service.js";
import type { PrismaService } from "../src/prisma/prisma.service.js";
import type { ZonesService } from "../src/zones/zones.service.js";

const impression = (promoId: string) => ({ promoId, type: "impression" as const });
const click = (promoId: string) => ({ promoId, type: "click" as const });

describe("the events a page sends", () => {
  const events = (count: number) => Array.from({ length: count }, (_, index) => impression(`promo-${index}`));

  it("takes 1 to 20 events, with an optional rounded position", () => {
    expect(HOME_PROMO_EVENTS_MAX).toBe(20);
    expect(homePromoEventsRequestSchema.safeParse({ events: events(1) }).success).toBe(true);
    expect(homePromoEventsRequestSchema.safeParse({ events: events(20), lat: 48.11, lng: -1.68 }).success).toBe(true);
    expect(homePromoEventsRequestSchema.safeParse({ events: [] }).success).toBe(false);
    expect(homePromoEventsRequestSchema.safeParse({ events: events(21) }).success).toBe(false);
  });

  it("refuses an unknown type, an empty id, half a position or one outside the country", () => {
    expect(homePromoEventsRequestSchema.safeParse({ events: [{ promoId: "a", type: "hover" }] }).success).toBe(false);
    expect(homePromoEventsRequestSchema.safeParse({ events: [{ promoId: "", type: "click" }] }).success).toBe(false);
    expect(homePromoEventsRequestSchema.safeParse({ events: events(1), lat: 48.11 }).success).toBe(false);
    expect(homePromoEventsRequestSchema.safeParse({ events: events(1), lat: 0, lng: 0 }).success).toBe(false);
  });

  it("carries nothing about the visitor", () => {
    const parsed = homePromoEventsRequestSchema.parse({ events: [{ promoId: "a", type: "click", userId: "u1", ip: "1.2.3.4" }], lat: 48.11, lng: -1.68, userId: "u1" });
    expect(parsed).toEqual({ events: [{ promoId: "a", type: "click" }], lat: 48.11, lng: -1.68 });
  });
});

describe("HomePromoStatsService.record", () => {
  /** What reaches the database: the SQL parameters, flattened (the day, the zone key, then each promo's id, impressions, clicks). */
  function recorder(zone: { id: string } | null = null) {
    const statements: unknown[][] = [];
    const zoneLookups: Array<[number, number]> = [];
    const client = {
      $executeRaw: async (_strings: TemplateStringsArray, ...values: unknown[]) => {
        statements.push(values.flatMap((value) => (value instanceof Prisma.Sql ? value.values : [value])));
        return 1;
      },
    };
    const zones = {
      findZoneForPoint: async (lat: number, lng: number) => {
        zoneLookups.push([lat, lng]);
        return zone;
      },
    };
    return { service: new HomePromoStatsService({ client } as unknown as PrismaService, zones as unknown as ZonesService), statements, zoneLookups };
  }

  it("adds up a batch per promo in a single statement", async () => {
    const { service, statements } = recorder();
    await service.record({ events: [impression("a"), impression("a"), click("a"), impression("b"), click("c"), click("c")] }, new Date("2030-06-01T12:00:00Z"));
    expect(statements).toEqual([["2030-06-01", "none", "a", 2, 1, "b", 1, 0, "c", 0, 2]]);
  });

  it("counts on the Paris day, which starts before UTC midnight", async () => {
    const { service, statements } = recorder();
    await service.record({ events: [impression("a")] }, new Date("2030-06-01T22:30:00Z"));
    expect(statements[0]![0]).toBe("2030-06-02");
  });

  it("keeps the visitor's zone, found from the rounded position, and never the position itself", async () => {
    const { service, statements, zoneLookups } = recorder({ id: "zone-rennes" });
    await service.record({ events: [click("a")], lat: 48.11, lng: -1.68 });
    expect(zoneLookups).toEqual([[48.11, -1.68]]);
    expect(statements[0]).toContain("zone-rennes");
    expect(statements[0]).not.toContain(48.11);
    expect(statements[0]).not.toContain(-1.68);
  });

  it("looks no zone up without a position, and files an out-of-zone visitor under 'none'", async () => {
    const withoutPosition = recorder({ id: "zone-rennes" });
    await withoutPosition.service.record({ events: [click("a")] });
    expect(withoutPosition.zoneLookups).toHaveLength(0);
    expect(withoutPosition.statements[0]![1]).toBe("none");

    const outside = recorder(null);
    await outside.service.record({ events: [click("a")], lat: 43.3, lng: 5.4 });
    expect(outside.statements[0]![1]).toBe("none");
  });
});

describe("HomePromoStatsService.summary", () => {
  it("sums the last 7 and 30 Paris days, today included, per block", async () => {
    const windows: Date[] = [];
    const sum = (impressions: number, clicks: number) => ({ _sum: { impressions, clicks } });
    const client = {
      homePromoDailyStat: {
        groupBy: async ({ where }: { where: { day: { gte: Date } } }) => {
          windows.push(where.day.gte);
          return where.day.gte.toISOString().startsWith("2030-06-05")
            ? [{ homePromoId: "a", ...sum(10, 2) }]
            : [
                { homePromoId: "a", ...sum(40, 8) },
                { homePromoId: "b", ...sum(5, 0) },
              ];
        },
      },
    };
    const service = new HomePromoStatsService({ client } as unknown as PrismaService, {} as ZonesService);
    // 22:30 UTC on June 10th is already the 11th in Paris: the windows start on June 5th and May 13th.
    const result = await service.summary(new Date("2030-06-10T22:30:00Z"));
    expect(windows.map((date) => date.toISOString().slice(0, 10))).toEqual(["2030-06-05", "2030-05-13"]);
    expect(adminHomePromoStatsResponseSchema.parse(result)).toEqual({
      stats: [
        { promoId: "a", last7Days: { impressions: 10, clicks: 2 }, last30Days: { impressions: 40, clicks: 8 } },
        // Nothing in the last 7 days: zeros, not a missing block.
        { promoId: "b", last7Days: { impressions: 0, clicks: 0 }, last30Days: { impressions: 5, clicks: 0 } },
      ],
    });
  });
});
