-- AlterTable
ALTER TABLE "Post" ADD COLUMN "videoUrls" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "ApplicationConfiguration"
ADD COLUMN "imageCompressionQuality" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN "allowVideoUploads" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "maximumVideoUploadSizeMb" DOUBLE PRECISION NOT NULL DEFAULT 25,
ADD COLUMN "maximumVideoDurationSeconds" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN "videoCompressionQuality" INTEGER NOT NULL DEFAULT 75;
