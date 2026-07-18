-- AlterTable
ALTER TABLE "Business" ADD COLUMN "reminderHoursBefore" INTEGER NOT NULL DEFAULT 24;

-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN "reminderSentAt" TIMESTAMP(3);
