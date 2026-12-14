-- Additive only: two nullable columns on orders, so the platform team can
-- mark an order incident as handled. Existing rows stay NULL (still open).

-- AlterTable
ALTER TABLE "orders" ADD COLUMN "incident_resolved_at" TIMESTAMP(3),
ADD COLUMN "incident_resolved_by_id" TEXT;
