-- AlterTable StudioSettings
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "fopGroup" TEXT NOT NULL DEFAULT 'NONE';
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "fopIncludeEsv" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "nextCertificateNumber" INTEGER NOT NULL DEFAULT 1;

-- AlterTable Shoot
ALTER TABLE "Shoot" ADD COLUMN IF NOT EXISTS "isTfp" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable Expense
ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "payerType" TEXT NOT NULL DEFAULT 'STUDIO';

-- CreateTable ShootExtra
CREATE TABLE IF NOT EXISTS "ShootExtra" (
    "id" TEXT NOT NULL,
    "shootId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "isPaid" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShootExtra_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ShootExtra_shootId_idx" ON "ShootExtra"("shootId");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ShootExtra_shootId_fkey'
    ) THEN
        ALTER TABLE "ShootExtra" ADD CONSTRAINT "ShootExtra_shootId_fkey" FOREIGN KEY ("shootId") REFERENCES "Shoot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- CreateTable GiftCertificate
CREATE TABLE IF NOT EXISTS "GiftCertificate" (
    "id" TEXT NOT NULL,
    "studioId" TEXT NOT NULL DEFAULT 'default',
    "code" TEXT NOT NULL,
    "buyerName" TEXT NOT NULL,
    "recipientName" TEXT NOT NULL,
    "serviceLabel" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" "Currency" NOT NULL DEFAULT 'EUR',
    "language" TEXT NOT NULL DEFAULT 'uk',
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "isPaid" BOOLEAN NOT NULL DEFAULT true,
    "redeemedShootId" TEXT,
    "redeemedAt" TIMESTAMP(3),
    "reminderSentAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GiftCertificate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "GiftCertificate_studioId_code_key" ON "GiftCertificate"("studioId", "code");
CREATE INDEX IF NOT EXISTS "GiftCertificate_studioId_isPaid_idx" ON "GiftCertificate"("studioId", "isPaid");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'GiftCertificate_studioId_fkey'
    ) THEN
        ALTER TABLE "GiftCertificate" ADD CONSTRAINT "GiftCertificate_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'GiftCertificate_redeemedShootId_fkey'
    ) THEN
        ALTER TABLE "GiftCertificate" ADD CONSTRAINT "GiftCertificate_redeemedShootId_fkey" FOREIGN KEY ("redeemedShootId") REFERENCES "Shoot"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
