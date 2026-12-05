-- CreateEnum
CREATE TYPE "shop_status" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "shop_image_fit" AS ENUM ('COVER', 'CONTAIN');

-- CreateEnum
CREATE TYPE "badge_tone" AS ENUM ('PINK', 'GOLD', 'CREAM', 'ORANGE', 'WINE', 'DANGER', 'SUCCESS');

-- CreateEnum
CREATE TYPE "shop_category_variant" AS ENUM ('DEFAULT', 'DEALS');

-- DropForeignKey
ALTER TABLE "shops" DROP CONSTRAINT "shops_owner_id_fkey";

-- Note: Prisma's diff wants to `DROP INDEX "shops_location_gist_idx"` here —
-- that GIST index is hand-written SQL (see the `init` migration) invisible to
-- its schema-driven diff. Removed from the generated file, same as
-- `dynamize_journey`.

-- AlterTable
ALTER TABLE "shops" ADD COLUMN     "city" TEXT NOT NULL DEFAULT 'Saint-Étienne',
ADD COLUMN     "description" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "image_fit" "shop_image_fit" NOT NULL DEFAULT 'COVER',
ADD COLUMN     "image_url" TEXT,
ADD COLUMN     "is_independent" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "neighborhood" TEXT,
ADD COLUMN     "opening_hours" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "pickup_minutes" INTEGER NOT NULL DEFAULT 15,
ADD COLUMN     "postal_code" TEXT,
ADD COLUMN     "promo_icon" TEXT,
ADD COLUMN     "promo_label" TEXT,
ADD COLUMN     "promo_tone" "badge_tone",
ADD COLUMN     "rating" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "review_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "status" "shop_status" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "street" TEXT,
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "owner_id" DROP NOT NULL;

-- The default only backfills rows that predate this migration (the seeded
-- shop); new shops always provide their own city.
ALTER TABLE "shops" ALTER COLUMN "city" DROP DEFAULT;

-- CreateTable
CREATE TABLE "shop_categories" (
    "id" TEXT NOT NULL,
    "shop_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "hint" TEXT NOT NULL DEFAULT '',
    "promo_section_title" TEXT,
    "variant" "shop_category_variant" NOT NULL DEFAULT 'DEFAULT',
    "image_url" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "shop_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "merchant_applications" (
    "id" TEXT NOT NULL,
    "shop_id" TEXT NOT NULL,
    "manager_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "siret" TEXT NOT NULL,
    "specialties" TEXT[],
    "services" TEXT[],
    "estimated_reference_count" INTEGER NOT NULL DEFAULT 0,
    "plan" TEXT NOT NULL,
    "kbis_file_name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "merchant_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "shop_categories_shop_id_slug_key" ON "shop_categories"("shop_id", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "merchant_applications_shop_id_key" ON "merchant_applications"("shop_id");

-- CreateIndex
CREATE UNIQUE INDEX "merchant_applications_siret_key" ON "merchant_applications"("siret");

-- CreateIndex
CREATE INDEX "shops_status_idx" ON "shops"("status");

-- AddForeignKey
ALTER TABLE "shops" ADD CONSTRAINT "shops_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_categories" ADD CONSTRAINT "shop_categories_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "merchant_applications" ADD CONSTRAINT "merchant_applications_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;
