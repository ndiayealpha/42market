-- Additive: the shop explicitly accepts each order before a deadline; past it,
-- the worker cancels the order (stock released, card hold cancelled).

-- AlterEnum
ALTER TYPE "order_event_type" ADD VALUE 'ACCEPTED';
ALTER TYPE "order_event_type" ADD VALUE 'ACCEPTANCE_EXPIRED';

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "acceptance_deadline_at" TIMESTAMP(3),
ADD COLUMN     "accepted_at" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "orders_status_acceptance_deadline_at_idx" ON "orders"("status", "acceptance_deadline_at");

-- Backfill: orders that already reached the shop before this step existed
-- count as accepted (no deadline), so none of them is cancelled by the new sweep.
UPDATE "orders"
SET "accepted_at" = COALESCE("preparation_started_at", "created_at")
WHERE "status" IN ('PREPARING', 'READY', 'COMPLETED');
