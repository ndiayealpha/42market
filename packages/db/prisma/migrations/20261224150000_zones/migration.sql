-- Geographic zones (additive only): a circle around a city, and the shop's zone.
-- `center` is PostGIS like `shops.location` (invisible to the generated Client).
CREATE TABLE "zones" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "country_code" TEXT NOT NULL DEFAULT 'FR',
    "center" geography(Point, 4326) NOT NULL,
    "radius_km" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "zones_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "zones_slug_key" ON "zones"("slug");

ALTER TABLE "shops" ADD COLUMN "zone_id" TEXT;

CREATE INDEX "shops_zone_id_idx" ON "shops"("zone_id");

ALTER TABLE "shops" ADD CONSTRAINT "shops_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The three launch zones (ST_MakePoint takes longitude first).
INSERT INTO "zones" ("id", "slug", "name", "center", "radius_km") VALUES
    ('ob0tyo0qmq82keozp9jxorih', 'saint-etienne', 'Saint-Étienne', ST_SetSRID(ST_MakePoint(4.3872, 45.4397), 4326)::geography, 25),
    ('j8pcta30mhmf9dvymm1mb10y', 'rennes', 'Rennes', ST_SetSRID(ST_MakePoint(-1.6778, 48.1173), 4326)::geography, 25),
    ('mf0r61vlf6fa39o1m96daafm', 'paris', 'Paris', ST_SetSRID(ST_MakePoint(2.3522, 48.8566), 4326)::geography, 30)
ON CONFLICT ("slug") DO NOTHING;

-- Backfill: each located shop joins the nearest zone whose circle contains it
-- (a shop without a location stays unplaced). Same rule as ZonesService.findZoneForPoint.
UPDATE "shops" SET "zone_id" = closest."zone_id"
FROM (
    SELECT DISTINCT ON (s."id") s."id" AS "shop_id", z."id" AS "zone_id"
    FROM "shops" s
    JOIN "zones" z ON ST_DWithin(s."location", z."center", z."radius_km" * 1000)
    WHERE s."location" IS NOT NULL AND s."zone_id" IS NULL
    ORDER BY s."id", ST_Distance(s."location", z."center"), z."slug"
) closest
WHERE "shops"."id" = closest."shop_id";
