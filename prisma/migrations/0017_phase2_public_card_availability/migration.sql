-- AlterTable StudioSettings
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "publicCardEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "showPublicAvailability" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "publicLeadDaysBuffer" INTEGER NOT NULL DEFAULT 2;
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "publicBioUk" TEXT;
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "publicBioDe" TEXT;
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "publicBioEn" TEXT;
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "publicInstagram" TEXT;
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "publicTelegram" TEXT;
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "publicWhatsapp" TEXT;
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "publicWebsite" TEXT;
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "publicLinksJson" TEXT;
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "impressumText" TEXT;
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "privacyPolicyUrl" TEXT;

-- AlterTable ShootBrief
ALTER TABLE "ShootBrief" ADD COLUMN IF NOT EXISTS "preferredSlot" TEXT;

-- CreateTable StudioBlockedDate
CREATE TABLE IF NOT EXISTS "StudioBlockedDate" (
    "id" TEXT NOT NULL,
    "studioId" TEXT NOT NULL DEFAULT 'default',
    "ymd" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudioBlockedDate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "StudioBlockedDate_studioId_ymd_key" ON "StudioBlockedDate"("studioId", "ymd");
CREATE INDEX IF NOT EXISTS "StudioBlockedDate_studioId_ymd_idx" ON "StudioBlockedDate"("studioId", "ymd");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'StudioBlockedDate_studioId_fkey'
    ) THEN
        ALTER TABLE "StudioBlockedDate" ADD CONSTRAINT "StudioBlockedDate_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
