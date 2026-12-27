-- AlterTable
ALTER TABLE "UserPreference" ADD COLUMN "totpSecret" TEXT;

-- Existing 2FA users have no per-account secret, so turn 2FA off for them to avoid a
-- login lockout; they can re-enable it from account settings.
UPDATE "UserPreference" SET "twoFactorAuthenticationEnabled" = false WHERE "totpSecret" IS NULL;
