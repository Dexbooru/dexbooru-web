-- AlterTable
-- Per-user TOTP secret (encrypted at rest). Nullable: only set once a user enrols in 2FA.
ALTER TABLE "UserPreference" ADD COLUMN "totpSecret" TEXT;
