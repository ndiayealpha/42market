-- Additive: extra photos of a shop's listing, shown after its main photo.
-- Existing rows get an empty list; nothing is rewritten.
ALTER TABLE "products" ADD COLUMN "gallery_image_urls" TEXT[] DEFAULT ARRAY[]::TEXT[];
