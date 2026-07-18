-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN "publicManageToken" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Appointment_publicManageToken_key" ON "Appointment"("publicManageToken");
