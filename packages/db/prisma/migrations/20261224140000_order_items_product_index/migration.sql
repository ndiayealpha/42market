-- Additive: popularity sorts and best sellers aggregate order_items per product.
CREATE INDEX IF NOT EXISTS "order_items_product_id_idx" ON "order_items"("product_id");
