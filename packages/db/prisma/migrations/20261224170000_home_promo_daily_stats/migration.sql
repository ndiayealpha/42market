-- How often a home block is shown and clicked, per Paris day and visitor zone.
-- Counters only (no user, no IP, no position); additive: nothing existing changes.
-- `zone_key` is the zone's id, or 'none' outside every zone.
CREATE TABLE "home_promo_daily_stats" (
    "home_promo_id" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "zone_key" TEXT NOT NULL DEFAULT 'none',
    "impressions" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "home_promo_daily_stats_pkey" PRIMARY KEY ("home_promo_id", "day", "zone_key")
);

CREATE INDEX "home_promo_daily_stats_day_idx" ON "home_promo_daily_stats"("day");

ALTER TABLE "home_promo_daily_stats" ADD CONSTRAINT "home_promo_daily_stats_home_promo_id_fkey" FOREIGN KEY ("home_promo_id") REFERENCES "home_promos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
