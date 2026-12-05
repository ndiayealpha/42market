-- AlterEnum
ALTER TYPE "session_revoked_reason" ADD VALUE 'PASSWORD_CHANGED';
ALTER TYPE "session_revoked_reason" ADD VALUE 'ACCOUNT_DELETED';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "deleted_at" TIMESTAMP(3),
ADD COLUMN     "password_changed_at" TIMESTAMP(3);
