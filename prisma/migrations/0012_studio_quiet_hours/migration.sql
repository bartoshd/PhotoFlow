-- AlterTable
ALTER TABLE "StudioSettings"
ADD COLUMN     "quietHoursEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "quietHoursStart" TEXT NOT NULL DEFAULT '21:30',
ADD COLUMN     "quietHoursEnd" TEXT NOT NULL DEFAULT '08:00',
ADD COLUMN     "eveningReminderStart" TEXT NOT NULL DEFAULT '18:00',
ADD COLUMN     "deliveryReminderEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "deliveryReminderDaysBefore" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "crewReminderDaysBefore" INTEGER NOT NULL DEFAULT 3;
