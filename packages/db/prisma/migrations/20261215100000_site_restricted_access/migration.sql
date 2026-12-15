-- Additive only: the admin "Accès restreint" switch on the settings row.
-- Defaults to off, so the site stays open exactly as before.

-- AlterTable
ALTER TABLE "platform_settings" ADD COLUMN "restricted_access" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "restricted_access_updated_at" TIMESTAMP(3),
ADD COLUMN "restricted_access_updated_by_id" TEXT;
