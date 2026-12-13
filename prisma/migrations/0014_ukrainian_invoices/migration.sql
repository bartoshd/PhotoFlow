-- AlterTable
ALTER TABLE "StudioSettings"
ADD COLUMN "invoiceLocale" TEXT NOT NULL DEFAULT 'de',
ADD COLUMN "bankName" TEXT,
ADD COLUMN "mfo" TEXT,
ADD COLUMN "fopGroupNote" TEXT,
ADD COLUMN "paymentUrl" TEXT;
