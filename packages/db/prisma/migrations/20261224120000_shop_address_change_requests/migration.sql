-- Shop moves to another postal code wait for the platform team (additive only).
CREATE TYPE "shop_address_change_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

CREATE TABLE "shop_address_change_requests" (
    "id" TEXT NOT NULL,
    "shop_id" TEXT NOT NULL,
    "street" TEXT,
    "postal_code" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "status" "shop_address_change_status" NOT NULL DEFAULT 'PENDING',
    "requested_by_id" TEXT,
    "reviewed_by_id" TEXT,
    "rejection_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMP(3),

    CONSTRAINT "shop_address_change_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "shop_address_change_requests_status_created_at_idx" ON "shop_address_change_requests"("status", "created_at");
CREATE INDEX "shop_address_change_requests_shop_id_status_idx" ON "shop_address_change_requests"("shop_id", "status");
-- At most one request waiting per shop (Prisma can't declare a partial index).
CREATE UNIQUE INDEX "shop_address_change_requests_one_pending_idx" ON "shop_address_change_requests"("shop_id") WHERE "status" = 'PENDING';

ALTER TABLE "shop_address_change_requests" ADD CONSTRAINT "shop_address_change_requests_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "shop_address_change_requests" ADD CONSTRAINT "shop_address_change_requests_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "shop_address_change_requests" ADD CONSTRAINT "shop_address_change_requests_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
