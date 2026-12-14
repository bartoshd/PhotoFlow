-- AlterTable
ALTER TABLE "Shoot" ADD COLUMN IF NOT EXISTS "deadlineDaysOffset" INTEGER;

-- CreateTable
CREATE TABLE IF NOT EXISTS "SavedLocation" (
    "id" TEXT NOT NULL,
    "studioId" TEXT NOT NULL DEFAULT 'default',
    "name" TEXT NOT NULL,
    "address" TEXT,
    "mapsUrl" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedLocation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SavedLocation_studioId_idx" ON "SavedLocation"("studioId");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'SavedLocation_studioId_fkey'
    ) THEN
        ALTER TABLE "SavedLocation" ADD CONSTRAINT "SavedLocation_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
