-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('SUPER_ADMIN', 'STUDIO_OWNER');

-- CreateEnum
CREATE TYPE "StudioStatus" AS ENUM ('PENDING', 'APPROVED', 'SUSPENDED');

-- CreateTable
CREATE TABLE "Studio" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "status" "StudioStatus" NOT NULL DEFAULT 'PENDING',
    "plan" TEXT NOT NULL DEFAULT 'TRIAL',
    "ownerName" TEXT,
    "ownerEmail" TEXT,
    "ownerPhone" TEXT,
    "notes" TEXT,
    "approvedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Studio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'STUDIO_OWNER',
    "studioId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- Seed default studio preserving all existing data without data loss
INSERT INTO "Studio" ("id", "name", "slug", "status", "plan", "approvedAt", "updatedAt")
VALUES (
    'default',
    COALESCE((SELECT "businessName" FROM "StudioSettings" WHERE "id" = 'default' LIMIT 1), 'BARTOSH Photography & Film'),
    'bartosh',
    'APPROVED',
    'FOUNDER',
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
)
ON CONFLICT ("id") DO NOTHING;

-- AlterTable StudioSettings
ALTER TABLE "StudioSettings"
ADD COLUMN "studioId" TEXT NOT NULL DEFAULT 'default',
ADD COLUMN "calendarToken" TEXT,
ADD COLUMN "telegramChatId" TEXT,
ADD COLUMN "telegramThreadId" INTEGER;

UPDATE "StudioSettings"
SET "studioId" = 'default'
WHERE "id" = 'default';

UPDATE "StudioSettings"
SET "calendarToken" = gen_random_uuid()::text
WHERE "calendarToken" IS NULL;

-- AlterTable root tenant entities
ALTER TABLE "Client" ADD COLUMN "studioId" TEXT NOT NULL DEFAULT 'default';
ALTER TABLE "Lead" ADD COLUMN "studioId" TEXT NOT NULL DEFAULT 'default';
ALTER TABLE "Shoot" ADD COLUMN "studioId" TEXT NOT NULL DEFAULT 'default';
ALTER TABLE "Contractor" ADD COLUMN "studioId" TEXT NOT NULL DEFAULT 'default';
ALTER TABLE "Expense" ADD COLUMN "studioId" TEXT NOT NULL DEFAULT 'default';
ALTER TABLE "GearPreset" ADD COLUMN "studioId" TEXT NOT NULL DEFAULT 'default';
ALTER TABLE "GearItem" ADD COLUMN "studioId" TEXT NOT NULL DEFAULT 'default';
ALTER TABLE "ShootBrief" ADD COLUMN "studioId" TEXT NOT NULL DEFAULT 'default';
ALTER TABLE "ServicePackage" ADD COLUMN "studioId" TEXT NOT NULL DEFAULT 'default';
ALTER TABLE "Quote" ADD COLUMN "studioId" TEXT NOT NULL DEFAULT 'default';
ALTER TABLE "AlbumProject" ADD COLUMN "studioId" TEXT NOT NULL DEFAULT 'default';

-- CreateIndex
CREATE UNIQUE INDEX "Studio_slug_key" ON "Studio"("slug");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_studioId_idx" ON "User"("studioId");

CREATE UNIQUE INDEX "StudioSettings_studioId_key" ON "StudioSettings"("studioId");
CREATE UNIQUE INDEX "StudioSettings_calendarToken_key" ON "StudioSettings"("calendarToken");

CREATE INDEX "Client_studioId_idx" ON "Client"("studioId");
CREATE INDEX "Lead_studioId_idx" ON "Lead"("studioId");
CREATE INDEX "Shoot_studioId_idx" ON "Shoot"("studioId");
CREATE INDEX "Contractor_studioId_idx" ON "Contractor"("studioId");
CREATE INDEX "Expense_studioId_idx" ON "Expense"("studioId");
CREATE INDEX "GearPreset_studioId_idx" ON "GearPreset"("studioId");
CREATE INDEX "GearItem_studioId_idx" ON "GearItem"("studioId");
CREATE INDEX "ShootBrief_studioId_idx" ON "ShootBrief"("studioId");
CREATE INDEX "ServicePackage_studioId_idx" ON "ServicePackage"("studioId");
CREATE INDEX "Quote_studioId_idx" ON "Quote"("studioId");
CREATE INDEX "AlbumProject_studioId_idx" ON "AlbumProject"("studioId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudioSettings" ADD CONSTRAINT "StudioSettings_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Client" ADD CONSTRAINT "Client_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Shoot" ADD CONSTRAINT "Shoot_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Contractor" ADD CONSTRAINT "Contractor_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GearPreset" ADD CONSTRAINT "GearPreset_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GearItem" ADD CONSTRAINT "GearItem_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShootBrief" ADD CONSTRAINT "ShootBrief_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ServicePackage" ADD CONSTRAINT "ServicePackage_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AlbumProject" ADD CONSTRAINT "AlbumProject_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
