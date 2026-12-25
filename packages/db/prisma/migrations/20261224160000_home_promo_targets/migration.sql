-- Home blocks lead to a shop, a product or a free link (`kind`), and are shown
-- to everyone, to the target shop's zone or to chosen zones (`scope`). Additive
-- only: the existing columns, `content` included, are left as they are.
CREATE TYPE "home_promo_kind" AS ENUM ('SHOP', 'PRODUCT', 'LINK');
CREATE TYPE "home_promo_scope" AS ENUM ('LOCAL', 'ZONES', 'NATIONAL');

ALTER TABLE "home_promos"
    ADD COLUMN "kind" "home_promo_kind" NOT NULL DEFAULT 'LINK',
    ADD COLUMN "shop_id" TEXT,
    ADD COLUMN "product_id" TEXT,
    ADD COLUMN "scope" "home_promo_scope" NOT NULL DEFAULT 'NATIONAL';

CREATE INDEX "home_promos_shop_id_idx" ON "home_promos"("shop_id");
CREATE INDEX "home_promos_product_id_idx" ON "home_promos"("product_id");

-- RESTRICT: a shop or product a block leads to can't be deleted from under it.
ALTER TABLE "home_promos" ADD CONSTRAINT "home_promos_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "home_promos" ADD CONSTRAINT "home_promos_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A product's shop is read through the product: only SHOP stores a shop_id.
ALTER TABLE "home_promos" ADD CONSTRAINT "home_promos_kind_target_check" CHECK (
    ("kind" = 'SHOP' AND "shop_id" IS NOT NULL AND "product_id" IS NULL)
    OR ("kind" = 'PRODUCT' AND "product_id" IS NOT NULL AND "shop_id" IS NULL)
    OR ("kind" = 'LINK' AND "shop_id" IS NULL AND "product_id" IS NULL)
);
-- LOCAL follows the target's shop: a free link has none.
ALTER TABLE "home_promos" ADD CONSTRAINT "home_promos_local_needs_target_check" CHECK ("scope" <> 'LOCAL' OR "kind" <> 'LINK');

-- The zones of a ZONES block.
CREATE TABLE "home_promo_zones" (
    "home_promo_id" TEXT NOT NULL,
    "zone_id" TEXT NOT NULL,

    CONSTRAINT "home_promo_zones_pkey" PRIMARY KEY ("home_promo_id", "zone_id")
);

CREATE INDEX "home_promo_zones_zone_id_idx" ON "home_promo_zones"("zone_id");

ALTER TABLE "home_promo_zones" ADD CONSTRAINT "home_promo_zones_home_promo_id_fkey" FOREIGN KEY ("home_promo_id") REFERENCES "home_promos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "home_promo_zones" ADD CONSTRAINT "home_promo_zones_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Takeover: a block whose `content.target` names an existing shop or product
-- becomes a SHOP/PRODUCT block shown to that shop's zone; every other block
-- stays what it was, a free link shown to everyone (the column defaults).
UPDATE "home_promos" hp SET "kind" = 'SHOP', "shop_id" = s."id", "scope" = 'LOCAL'
FROM "shops" s
WHERE hp."content"->'target'->>'type' = 'SHOP' AND s."id" = hp."content"->'target'->>'shopId';

UPDATE "home_promos" hp SET "kind" = 'PRODUCT', "product_id" = p."id", "scope" = 'LOCAL'
FROM "products" p
WHERE hp."content"->'target'->>'type' = 'PRODUCT' AND p."id" = hp."content"->'target'->>'productId';
