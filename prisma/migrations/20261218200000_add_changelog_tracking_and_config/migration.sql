-- AlterTable
ALTER TABLE "UserPreference"
ADD COLUMN "lastSeenChangelogVersion" TEXT;

-- AlterTable
ALTER TABLE "ApplicationConfiguration"
ADD COLUMN "autoOpenChangelogModalForUsers" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "autoOpenChangelogModalForGuests" BOOLEAN NOT NULL DEFAULT false;
