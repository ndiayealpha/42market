-- Additive: the shop's optional photo of the packed order, and an event for articles marked unavailable (order kept).

-- AlterEnum
ALTER TYPE "order_event_type" ADD VALUE 'ITEMS_UNAVAILABLE';

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "packing_photo_at" TIMESTAMP(3),
ADD COLUMN     "packing_photo_url" TEXT;
