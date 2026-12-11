-- Lot 4 (new-order alerts): when the worker re-alerted the shop about an
-- order still waiting for acceptance. Additive only.
ALTER TABLE "orders" ADD COLUMN "acceptance_reminded_at" TIMESTAMP(3);
