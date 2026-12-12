-- AlterTable
ALTER TABLE "StudioSettings"
ADD COLUMN "logoUrl" TEXT,
ADD COLUMN "brandColor" TEXT NOT NULL DEFAULT '#18181b',
ADD COLUMN "monthlyGoal" DECIMAL(10,2),
ADD COLUMN "monthlyGoalCurrency" "Currency" NOT NULL DEFAULT 'EUR';

-- CreateTable
CREATE TABLE "ShootBrief" (
    "id" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'uk',
    "clientName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "instagram" TEXT,
    "telegram" TEXT,
    "shootType" TEXT,
    "desiredDate" TIMESTAMP(3),
    "location" TEXT,
    "budget" TEXT,
    "moodNotes" TEXT,
    "referencesText" TEXT,
    "clientId" TEXT,
    "leadId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShootBrief_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ShootBrief_leadId_key" ON "ShootBrief"("leadId");

-- AddForeignKey
ALTER TABLE "ShootBrief" ADD CONSTRAINT "ShootBrief_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShootBrief" ADD CONSTRAINT "ShootBrief_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;
