import { Injectable } from "@nestjs/common";
import type { AdminHomePromoStatsResponse, HomePromoCounts, HomePromoEventsRequest } from "@42markets/contracts";
import { Prisma } from "@42markets/db";

import { DAY_MS } from "../catalog/product-rules.js";
import { parisDate } from "../common/paris-time.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { ZonesService } from "../zones/zones.service.js";

/** Zone key of a visitor outside every zone, or who shared no position. */
const NO_ZONE = "none";

/**
 * How often each home block is shown and clicked, per Paris day and visitor
 * zone. Counters only: no user, no IP, no position (the zone is found from the
 * rounded point the page sends, then only its id is kept).
 */
@Injectable()
export class HomePromoStatsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly zones: ZonesService
  ) {}

  private get db() {
    return this.prisma.client;
  }

  /** Adds a batch to today's counters of the visitor's zone, in one statement. A promo id that doesn't exist is skipped. */
  async record({ events, lat, lng }: HomePromoEventsRequest, now = new Date()): Promise<void> {
    const perPromo = new Map<string, HomePromoCounts>();
    for (const { promoId, type } of events) {
      const counts = perPromo.get(promoId) ?? { impressions: 0, clicks: 0 };
      if (type === "impression") counts.impressions += 1;
      else counts.clicks += 1;
      perPromo.set(promoId, counts);
    }
    const zone = lat !== undefined && lng !== undefined ? await this.zones.findZoneForPoint(lat, lng) : null;
    const values = [...perPromo].map(([promoId, counts]) => Prisma.sql`(${promoId}::text, ${counts.impressions}::int, ${counts.clicks}::int)`);
    await this.db.$executeRaw`
      INSERT INTO home_promo_daily_stats (home_promo_id, day, zone_key, impressions, clicks)
      SELECT v.promo_id, ${parisDate(now).dateIso}::date, ${zone?.id ?? NO_ZONE}::text, v.impressions, v.clicks
      FROM (VALUES ${Prisma.join(values)}) AS v(promo_id, impressions, clicks)
      JOIN home_promos hp ON hp.id = v.promo_id
      ON CONFLICT (home_promo_id, day, zone_key) DO UPDATE
      SET impressions = home_promo_daily_stats.impressions + EXCLUDED.impressions,
          clicks = home_promo_daily_stats.clicks + EXCLUDED.clicks`;
  }

  /** Every block's figures over the last 7 and 30 Paris days, today included. */
  async summary(now = new Date()): Promise<AdminHomePromoStatsResponse> {
    const today = Date.parse(`${parisDate(now).dateIso}T00:00:00Z`);
    const totals = (days: number) =>
      this.db.homePromoDailyStat.groupBy({ by: ["homePromoId"], where: { day: { gte: new Date(today - (days - 1) * DAY_MS) } }, _sum: { impressions: true, clicks: true } });
    const [week, month] = await Promise.all([totals(7), totals(30)]);
    const counts = (row?: { _sum: { impressions: number | null; clicks: number | null } }): HomePromoCounts => ({ impressions: row?._sum.impressions ?? 0, clicks: row?._sum.clicks ?? 0 });
    const weekById = new Map(week.map((row) => [row.homePromoId, row]));
    return { stats: month.map((row) => ({ promoId: row.homePromoId, last7Days: counts(weekById.get(row.homePromoId)), last30Days: counts(row) })) };
  }
}
