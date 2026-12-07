-- AlterTable
ALTER TABLE "Shoot" ADD COLUMN "invoiceNumber" TEXT;

-- CreateTable
CREATE TABLE "GearItem" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'Інше',
    "serialNumber" TEXT,
    "purchasePrice" DECIMAL(10,2),
    "currency" "Currency" NOT NULL DEFAULT 'EUR',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GearItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudioSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "businessName" TEXT NOT NULL DEFAULT 'PhotoFlow Studio',
    "ownerName" TEXT,
    "address" TEXT,
    "taxId" TEXT,
    "iban" TEXT,
    "bic" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "isKleinunternehmer" BOOLEAN NOT NULL DEFAULT true,
    "nextInvoiceNumber" INTEGER NOT NULL DEFAULT 1,
    "webhookSecret" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudioSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModelRelease" (
    "id" TEXT NOT NULL,
    "shootId" TEXT NOT NULL,
    "signerName" TEXT NOT NULL,
    "signerDocument" TEXT,
    "signatureDataUrl" TEXT NOT NULL,
    "signedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModelRelease_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ModelRelease_shootId_key" ON "ModelRelease"("shootId");

-- AddForeignKey
ALTER TABLE "ModelRelease" ADD CONSTRAINT "ModelRelease_shootId_fkey" FOREIGN KEY ("shootId") REFERENCES "Shoot"("id") ON DELETE CASCADE ON UPDATE CASCADE;