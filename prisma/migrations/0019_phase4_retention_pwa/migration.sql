-- AlterTable Client
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "birthDate" TIMESTAMP(3);
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "followUpAt" TIMESTAMP(3);
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "followUpNote" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "lastBirthdayNotifiedYear" INTEGER;

-- AlterTable StudioSettings
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "birthdayReminderEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "StudioSettings" ADD COLUMN IF NOT EXISTS "birthdayReminderDaysBefore" INTEGER NOT NULL DEFAULT 1;
