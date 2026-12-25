import { HOME_PROMO_TEMPLATE_DEFINITIONS } from "@42markets/contracts";
import { createId } from "@paralleldrive/cuid2";

import { HomePromoStatsService } from "../src/home-promos/home-promo-stats.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { ZonesService } from "../src/zones/zones.service.js";
import { rolledBack, type RollbackTx } from "./helpers/rolled-back.js";

const NOW = new Date("2030-06-10T10:00:00Z");
const DAY = 86_400_000;
const RENNES = { lat: 48.11, lng: -1.68 };

/**
 * Impressions and clicks against the real schema (primary key, upsert, cascade).
 * Every test runs in a transaction that is ALWAYS rolled back.
 */
describe("home promo statistics (database)", () => {
  const prisma = new PrismaService();
  afterAll(() => prisma.onModuleDestroy());

  const serviceOn = (tx: RollbackTx) => {
    const db = { client: tx } as unknown as PrismaService;
    return new HomePromoStatsService(db, new ZonesService(db));
  };

  const insertPromo = async (tx: RollbackTx) => {
    const id = createId();
    await tx.homePromo.create({ data: { id, template: "CUSTOM", status: "PUBLISHED", position: 1000, content: HOME_PROMO_TEMPLATE_DEFINITIONS.CUSTOM.defaults } });
    return id;
  };

  const rows = (tx: RollbackTx, homePromoId: string) =>
    tx.homePromoDailyStat.findMany({ where: { homePromoId }, select: { day: true, zoneKey: true, impressions: true, clicks: true } });

  it("adds each batch to the day's counters of the visitor's zone, and ignores a promo that doesn't exist", async () => {
    await rolledBack(prisma, async (tx) => {
      const promoId = await insertPromo(tx);
      const rennes = (await tx.zone.findUniqueOrThrow({ where: { slug: "rennes" }, select: { id: true } })).id;
      const service = serviceOn(tx);

      await service.record({ events: [{ promoId, type: "impression" }, { promoId, type: "impression" }, { promoId, type: "click" }, { promoId: "deleted-long-ago", type: "click" }] }, NOW);
      await service.record({ events: [{ promoId, type: "impression" }] }, NOW);
      await service.record({ events: [{ promoId, type: "click" }], ...RENNES }, NOW);
      await service.record({ events: [{ promoId, type: "impression" }] }, new Date(NOW.getTime() + DAY));

      const stored = await rows(tx, promoId);
      const at = (day: string, zoneKey: string) => stored.find((row) => row.day.toISOString().startsWith(day) && row.zoneKey === zoneKey);
      expect(stored).toHaveLength(3);
      expect(at("2030-06-10", "none")).toMatchObject({ impressions: 3, clicks: 1 });
      expect(at("2030-06-10", rennes)).toMatchObject({ impressions: 0, clicks: 1 });
      expect(at("2030-06-11", "none")).toMatchObject({ impressions: 1, clicks: 0 });
      expect(await tx.homePromoDailyStat.count({ where: { homePromoId: "deleted-long-ago" } })).toBe(0);
    });
  });

  it("sums the last 7 and 30 days per block, and goes with the block when it is deleted", async () => {
    await rolledBack(prisma, async (tx) => {
      const [busy, quiet] = [await insertPromo(tx), await insertPromo(tx)];
      const service = serviceOn(tx);
      const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY);
      for (const days of [0, 6, 7, 29, 30]) {
        await service.record({ events: [{ promoId: busy, type: "impression" }, { promoId: busy, type: "impression" }, { promoId: busy, type: "click" }] }, daysAgo(days));
      }
      await service.record({ events: [{ promoId: quiet, type: "impression" }] }, daysAgo(20));

      const { stats } = await service.summary(NOW);
      const of = (id: string) => stats.find((entry) => entry.promoId === id);
      // Days 0 and 6 are in the week; 0, 6, 7 and 29 in the month (30 days ago is out).
      expect(of(busy)).toEqual({ promoId: busy, last7Days: { impressions: 4, clicks: 2 }, last30Days: { impressions: 8, clicks: 4 } });
      expect(of(quiet)).toEqual({ promoId: quiet, last7Days: { impressions: 0, clicks: 0 }, last30Days: { impressions: 1, clicks: 0 } });

      await tx.homePromo.delete({ where: { id: busy } });
      expect(await tx.homePromoDailyStat.count({ where: { homePromoId: busy } })).toBe(0);
    });
  });
});
