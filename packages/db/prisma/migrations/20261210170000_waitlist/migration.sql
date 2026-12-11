-- Lot 6 (geography + waitlist): people waiting for a shop near them. Additive only.
CREATE TYPE "waitlist_role" AS ENUM ('CUSTOMER', 'MERCHANT');

CREATE TABLE "waitlist_entries" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "postal_code" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "role" "waitlist_role" NOT NULL,
    "consent_at" TIMESTAMP(3) NOT NULL,
    "confirmed_at" TIMESTAMP(3),
    "confirm_token_hash" TEXT,
    "confirm_token_expires_at" TIMESTAMP(3),
    "unsubscribe_token" TEXT NOT NULL,
    "unsubscribed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "waitlist_entries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "waitlist_entries_confirm_token_hash_key" ON "waitlist_entries"("confirm_token_hash");
CREATE UNIQUE INDEX "waitlist_entries_unsubscribe_token_key" ON "waitlist_entries"("unsubscribe_token");
CREATE UNIQUE INDEX "waitlist_entries_email_postal_code_key" ON "waitlist_entries"("email", "postal_code");
CREATE INDEX "waitlist_entries_postal_code_idx" ON "waitlist_entries"("postal_code");
