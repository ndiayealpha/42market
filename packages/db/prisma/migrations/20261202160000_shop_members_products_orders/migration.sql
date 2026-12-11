-- Note: Prisma's diff wants to `DROP INDEX "shops_location_gist_idx"` —
-- hand-written GIST index invisible to its schema diff (see `init`), kept.

-- CreateEnum
CREATE TYPE "order_refusal_reason" AS ENUM ('PRODUITS_MANQUANTS', 'RUPTURE_STOCK', 'BOUTIQUE_FERMEE');

-- CreateEnum
CREATE TYPE "shop_member_role" AS ENUM ('OWNER', 'MANAGER', 'MEMBER');

-- CreateEnum
CREATE TYPE "product_tag" AS ENUM ('FRAIS', 'MUR_A_POINT', 'FORT', 'ARRIVAGE', 'EN_CAS', 'TOP_VENTE', 'PARFUME_DOUX', 'ARTISANAL');

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "is_available" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "is_packed" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "product_id" DROP NOT NULL;

-- CreateTable
CREATE TABLE "shop_members" (
    "id" TEXT NOT NULL,
    "shop_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" "shop_member_role" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" TEXT NOT NULL,
    "shop_id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "packaging_label" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "compare_at_price" DOUBLE PRECISION,
    "image_url" TEXT,
    "tag" "product_tag",
    "origin" TEXT,
    "sku" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "stock_quantity" INTEGER NOT NULL DEFAULT 0,
    "stock_unit" TEXT NOT NULL DEFAULT 'pièces',
    "low_stock_threshold" INTEGER NOT NULL DEFAULT 5,
    "expires_at" TIMESTAMP(3),
    "promo_starts_at" TIMESTAMP(3),
    "promo_ends_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- ---------------------------------------------------------------------------
-- Data moves (hand-written): no information is lost.
-- ---------------------------------------------------------------------------

-- 1. shops.owner_id → shop_members (OWNER), then drop the column.
INSERT INTO "shop_members" ("id", "shop_id", "user_id", "role")
SELECT 'sm_' || "id", "id", "owner_id", 'OWNER' FROM "shops" WHERE "owner_id" IS NOT NULL;

ALTER TABLE "shops" DROP CONSTRAINT "shops_owner_id_fkey";
ALTER TABLE "shops" DROP COLUMN "owner_id",
ADD COLUMN     "gallery_image_urls" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- 2. orders.store_slug → orders.shop_id (FK). Fails loudly (NOT NULL) if an
--    order points at a slug with no shop, rather than silently orphaning it.
ALTER TABLE "orders" ADD COLUMN "shop_id" TEXT,
ADD COLUMN     "note" TEXT,
ADD COLUMN     "refusal_reason" "order_refusal_reason";
UPDATE "orders" o SET "shop_id" = s."id" FROM "shops" s WHERE s."slug" = o."store_slug";
ALTER TABLE "orders" ALTER COLUMN "shop_id" SET NOT NULL;
ALTER TABLE "orders" DROP COLUMN "store_slug";

-- 3. order_items.product_id was a free-form catalog id: keep it only when it
--    matches a real product (none can yet — the table is new), the line's
--    own snapshot (name, price, label) stays intact either way.
UPDATE "order_items" SET "product_id" = NULL
WHERE "product_id" IS NOT NULL AND "product_id" NOT IN (SELECT "id" FROM "products");

-- CreateIndex
CREATE INDEX "shop_members_user_id_idx" ON "shop_members"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "shop_members_shop_id_user_id_key" ON "shop_members"("shop_id", "user_id");

-- CreateIndex
CREATE INDEX "products_category_id_idx" ON "products"("category_id");

-- CreateIndex
CREATE UNIQUE INDEX "products_shop_id_slug_key" ON "products"("shop_id", "slug");

-- CreateIndex
CREATE INDEX "order_items_order_id_idx" ON "order_items"("order_id");

-- CreateIndex
CREATE INDEX "orders_shop_id_status_idx" ON "orders"("shop_id", "status");

-- AddForeignKey
ALTER TABLE "shop_members" ADD CONSTRAINT "shop_members_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_members" ADD CONSTRAINT "shop_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "shop_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

