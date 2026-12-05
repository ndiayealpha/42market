-- Lot 5: the pickup reminder is sent at most once per order (logged as an
-- order event), and the notification feed is read newest-first per user.

-- AlterEnum
ALTER TYPE "order_event_type" ADD VALUE 'PICKUP_REMINDER_SENT';

-- CreateIndex
CREATE INDEX "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at");
