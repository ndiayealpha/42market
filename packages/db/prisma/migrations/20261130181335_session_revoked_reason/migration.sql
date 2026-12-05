-- CreateEnum
CREATE TYPE "session_revoked_reason" AS ENUM ('ROTATED', 'LOGOUT', 'LOGOUT_ALL', 'PASSWORD_RESET');

-- Note: unrelated to this migration. Prisma's diff wants to
-- `DROP INDEX "shops_location_gist_idx"` here because that GIST index is
-- hand-written SQL (see the `init` migration) invisible to its schema-driven
-- diff — removed from the generated file, see schema.prisma's PostGIS note.

-- AlterTable
ALTER TABLE "sessions" ADD COLUMN     "revoked_reason" "session_revoked_reason";
