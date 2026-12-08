-- Global product catalog: a shared reference sheet per product
-- (catalog_products), and each shop's listing (products) pointing at it.
-- Additive only: nothing is dropped, every existing listing is kept and
-- linked to a reference sheet built from its own data.

-- Trigram index support for the catalog search (ILIKE '%…%').
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "catalog_product_id" TEXT;

-- CreateTable
CREATE TABLE "catalog_products" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "gtin" TEXT,
    "name" TEXT NOT NULL,
    "brand" TEXT,
    "category_slug" TEXT NOT NULL,
    "subcategory" TEXT,
    "description" TEXT NOT NULL DEFAULT '',
    "image_url" TEXT,
    "packaging_label" TEXT NOT NULL,
    "stock_unit" TEXT NOT NULL DEFAULT 'pièces',
    "origin" TEXT,
    "search_text" TEXT NOT NULL,
    "created_by_shop_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "catalog_products_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "catalog_products_reference_key" ON "catalog_products"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "catalog_products_gtin_key" ON "catalog_products"("gtin");

-- CreateIndex
CREATE INDEX "catalog_products_search_text_trgm_idx" ON "catalog_products" USING GIN ("search_text" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "catalog_products_category_slug_idx" ON "catalog_products"("category_slug");

-- CreateIndex
CREATE INDEX "products_catalog_product_id_idx" ON "products"("catalog_product_id");

-- CreateIndex
CREATE UNIQUE INDEX "products_shop_id_catalog_product_id_key" ON "products"("shop_id", "catalog_product_id");

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_catalog_product_id_fkey" FOREIGN KEY ("catalog_product_id") REFERENCES "catalog_products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_products" ADD CONSTRAINT "catalog_products_created_by_shop_id_fkey" FOREIGN KEY ("created_by_shop_id") REFERENCES "shops"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: one reference sheet per existing listing, built from its own
-- fields, then the listing is linked to it. search_text mirrors the API's
-- `normalizeSearchText` (lower-case, accents removed) — spelled out because
-- the database's C locale doesn't lower-case accented letters.
INSERT INTO "catalog_products" ("id", "reference", "name", "category_slug", "description", "image_url", "packaging_label", "stock_unit", "origin", "search_text", "created_by_shop_id", "created_at", "updated_at")
SELECT
    'cat_' || p."id",
    '42M-' || upper(substr(md5(p."id"), 1, 8)),
    p."name",
    c."slug",
    p."description",
    p."image_url",
    p."packaging_label",
    p."stock_unit",
    p."origin",
    lower(translate(
        replace(replace(replace(replace(p."name" || ' ' || '42M-' || upper(substr(md5(p."id"), 1, 8)), 'œ', 'oe'), 'Œ', 'oe'), 'æ', 'ae'), 'Æ', 'ae'),
        'àâäáãåçéèêëíìîïñóòôöõúùûüýÿÀÂÄÁÃÅÇÉÈÊËÍÌÎÏÑÓÒÔÖÕÚÙÛÜÝŸ',
        'aaaaaaceeeeiiiinooooouuuuyyaaaaaaceeeeiiiinooooouuuuyy'
    )),
    p."shop_id",
    p."created_at",
    p."updated_at"
FROM "products" p
JOIN "shop_categories" c ON c."id" = p."category_id";

UPDATE "products" SET "catalog_product_id" = 'cat_' || "id" WHERE "catalog_product_id" IS NULL;
