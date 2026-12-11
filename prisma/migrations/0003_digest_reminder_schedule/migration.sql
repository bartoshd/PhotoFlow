-- AlterTable
ALTER TABLE "Shoot" ADD COLUMN "reminderSentAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "StudioSettings"
ADD COLUMN "digestEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "digestTime" TEXT NOT NULL DEFAULT '08:00',
ADD COLUMN "digestTimezone" TEXT NOT NULL DEFAULT 'Europe/Berlin',
ADD COLUMN "lastDigestDate" TEXT,
ADD COLUMN "shootReminderEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "shootReminderHoursBefore" INTEGER NOT NULL DEFAULT 24;
