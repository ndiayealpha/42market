-- AlterTable: in-store services shown on the listing (additive).
ALTER TABLE "shops" ADD COLUMN "services" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Seed each shop's services from the ones declared in its merchant application
-- (only the values the listing knows; nothing is removed or overwritten elsewhere).
UPDATE "shops" AS s
SET "services" = ARRAY(
  SELECT DISTINCT v FROM unnest(a."services") AS v
  WHERE v IN ('point-relais-colis', 'transfert-argent', 'envoi-colis', 'boucherie-halal', 'cosmetiques')
)
FROM "merchant_applications" AS a
WHERE a."shop_id" = s."id";

-- CreateTable: newsletter sign-ups from the public footer.
CREATE TABLE "newsletter_subscribers" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "unsubscribe_token" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'footer',
    "consented_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed_at" TIMESTAMP(3),
    "confirm_token_hash" TEXT,
    "confirm_token_expires_at" TIMESTAMP(3),
    "unsubscribed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "newsletter_subscribers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "newsletter_subscribers_email_key" ON "newsletter_subscribers"("email");
CREATE UNIQUE INDEX "newsletter_subscribers_unsubscribe_token_key" ON "newsletter_subscribers"("unsubscribe_token");
CREATE UNIQUE INDEX "newsletter_subscribers_confirm_token_hash_key" ON "newsletter_subscribers"("confirm_token_hash");
CREATE INDEX "newsletter_subscribers_confirmed_at_unsubscribed_at_idx" ON "newsletter_subscribers"("confirmed_at", "unsubscribed_at");
