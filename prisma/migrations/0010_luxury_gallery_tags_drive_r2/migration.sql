-- AlterTable
ALTER TABLE "Shoot"
ADD COLUMN "galleryDriveUrl" TEXT,
ADD COLUMN "galleryArchiveUrl" TEXT,
ADD COLUMN "allowGalleryDownload" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "gallerySelectionSubmittedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ProofingImage"
ADD COLUMN "downloadUrl" TEXT,
ADD COLUMN "storageKey" TEXT,
ADD COLUMN "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;
