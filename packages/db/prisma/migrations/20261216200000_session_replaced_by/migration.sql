-- Additive: which session replaced a rotated one (refresh-token recovery after a lost response).
ALTER TABLE "sessions" ADD COLUMN "replaced_by_id" TEXT;
