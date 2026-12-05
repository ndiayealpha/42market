-- CreateEnum
CREATE TYPE "order_actor" AS ENUM ('CUSTOMER', 'MERCHANT', 'SYSTEM');

-- CreateEnum
CREATE TYPE "order_event_type" AS ENUM ('PLACED', 'PREPARATION_STARTED', 'READY', 'COMPLETED', 'REFUSED', 'CANCELLED_BY_CUSTOMER', 'EXPIRED', 'PICKUP_PIN_REJECTED');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "cancelled_at" TIMESTAMP(3),
ADD COLUMN     "cancelled_by" "order_actor";

-- CreateTable
CREATE TABLE "order_events" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "type" "order_event_type" NOT NULL,
    "actor" "order_actor" NOT NULL,
    "actor_user_id" TEXT,
    "data" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "order_events_order_id_created_at_idx" ON "order_events"("order_id", "created_at");

-- CreateIndex
CREATE INDEX "orders_status_pickup_end_at_idx" ON "orders"("status", "pickup_end_at");

-- AddForeignKey
ALTER TABLE "order_events" ADD CONSTRAINT "order_events_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_events" ADD CONSTRAINT "order_events_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Backfill: every order cancelled before this migration was a shop refusal
-- (customers could not cancel and nothing expired orders yet).
UPDATE "orders" SET "cancelled_by" = 'MERCHANT', "cancelled_at" = "updated_at" WHERE "status" = 'CANCELLED' AND "cancelled_by" IS NULL;
