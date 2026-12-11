-- Lot 3 (shop readiness): a shop goes online only once its owner opens it,
-- and can pause new orders. Additive only.
ALTER TABLE "shops" ADD COLUMN "opened_at" TIMESTAMP(3);
ALTER TABLE "shops" ADD COLUMN "orders_paused_at" TIMESTAMP(3);
ALTER TABLE "shops" ADD COLUMN "alert_tested_at" TIMESTAMP(3);

-- Shops already online stay online: nothing disappears from the listing.
UPDATE "shops" SET "opened_at" = CURRENT_TIMESTAMP WHERE "status" = 'ACTIVE';
