-- Stripe Connect (additive only). Each shop gets its own Stripe account
-- (merchant configuration, direct charges): card sales are made on it and
-- the platform keeps its commission as an application fee at capture.

-- CreateEnum
CREATE TYPE "StripeAccountStatus" AS ENUM ('NOT_CONNECTED', 'ONBOARDING_REQUIRED', 'PENDING', 'RESTRICTED', 'ENABLED', 'DISABLED');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "platform_fee_cents" INTEGER,
ADD COLUMN     "stripe_account_id" TEXT;

-- AlterTable
ALTER TABLE "shops" ADD COLUMN     "stripe_account_id" TEXT,
ADD COLUMN     "stripe_account_snapshot" JSONB,
ADD COLUMN     "stripe_account_status" "StripeAccountStatus" NOT NULL DEFAULT 'NOT_CONNECTED',
ADD COLUMN     "stripe_account_synced_at" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "shops_stripe_account_id_key" ON "shops"("stripe_account_id");
