-- Additive only: a new settings table (seeded with the values that were
-- hard-coded until now) and a nullable column on orders.

-- AlterTable
ALTER TABLE "orders" ADD COLUMN "platform_fee_percent" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "platform_settings" (
    "id" TEXT NOT NULL DEFAULT 'platform',
    "commission_percent" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "acceptance_minutes" INTEGER NOT NULL DEFAULT 15,
    "acceptance_reminder_minutes" INTEGER NOT NULL DEFAULT 5,
    "pickup_lead_minutes" INTEGER NOT NULL DEFAULT 20,
    "slot_duration_minutes" INTEGER NOT NULL DEFAULT 60,
    "express_ready_minutes" INTEGER NOT NULL DEFAULT 15,
    "max_days_ahead" INTEGER NOT NULL DEFAULT 14,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by_id" TEXT,

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("id")
);

INSERT INTO "platform_settings" ("id") VALUES ('platform') ON CONFLICT DO NOTHING;
