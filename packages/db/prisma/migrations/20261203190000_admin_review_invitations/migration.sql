-- CreateEnum
CREATE TYPE "merchant_application_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "merchant_applications" ADD COLUMN     "kbis_storage_key" TEXT,
ADD COLUMN     "rejection_reason" TEXT,
ADD COLUMN     "reviewed_at" TIMESTAMP(3),
ADD COLUMN     "reviewed_by_id" TEXT,
ADD COLUMN     "status" "merchant_application_status" NOT NULL DEFAULT 'PENDING';

-- CreateTable
CREATE TABLE "shop_invitations" (
    "id" TEXT NOT NULL,
    "shop_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "shop_member_role" NOT NULL,
    "token_hash" TEXT NOT NULL,
    "invited_by_id" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "accepted_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "shop_invitations_token_hash_key" ON "shop_invitations"("token_hash");

-- CreateIndex
CREATE INDEX "shop_invitations_shop_id_idx" ON "shop_invitations"("shop_id");

-- CreateIndex
CREATE INDEX "shop_invitations_email_idx" ON "shop_invitations"("email");

-- CreateIndex
CREATE INDEX "merchant_applications_status_created_at_idx" ON "merchant_applications"("status", "created_at");

-- AddForeignKey
ALTER TABLE "merchant_applications" ADD CONSTRAINT "merchant_applications_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_invitations" ADD CONSTRAINT "shop_invitations_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_invitations" ADD CONSTRAINT "shop_invitations_invited_by_id_fkey" FOREIGN KEY ("invited_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Backfill: an application whose shop is already live was approved (by hand, before this review flow existed).
UPDATE "merchant_applications" ma SET "status" = 'APPROVED'
FROM "shops" s WHERE s."id" = ma."shop_id" AND s."status" = 'ACTIVE';
