-- AlterTable
ALTER TABLE "Client"
ADD COLUMN "whatsapp" TEXT,
ADD COLUMN "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "syncUpdatedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Lead"
ADD COLUMN "nextActionAt" TIMESTAMP(3),
ADD COLUMN "nextActionNote" TEXT,
ADD COLUMN "stageChangedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "ClientActivity" (
    "id" TEXT NOT NULL,
    "clientId" TEXT,
    "leadId" TEXT,
    "type" TEXT NOT NULL DEFAULT 'NOTE',
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientActivity_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "StudioSettings"
ADD COLUMN "googleSheetsEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "googleSheetsWebAppUrl" TEXT,
ADD COLUMN "googleSheetsSyncSecret" TEXT,
ADD COLUMN "googleSheetsLastSyncAt" TIMESTAMP(3);

-- AddForeignKey
ALTER TABLE "ClientActivity" ADD CONSTRAINT "ClientActivity_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientActivity" ADD CONSTRAINT "ClientActivity_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
