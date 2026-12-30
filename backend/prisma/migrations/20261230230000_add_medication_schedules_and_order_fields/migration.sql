-- CreateEnum
CREATE TYPE "MedicationFrequency" AS ENUM ('ONCE_DAILY', 'TWICE_DAILY', 'THREE_TIMES_DAILY', 'FOUR_TIMES_DAILY', 'EVERY_4_HOURS', 'EVERY_6_HOURS', 'EVERY_8_HOURS', 'EVERY_12_HOURS', 'AT_BEDTIME', 'AS_NEEDED', 'CUSTOM');

-- CreateEnum
CREATE TYPE "MedicationDurationUnit" AS ENUM ('DAY', 'WEEK', 'MONTH');

-- CreateEnum
CREATE TYPE "MedicationReminderStatus" AS ENUM ('PENDING', 'SENT', 'TAKEN', 'SKIPPED', 'MISSED', 'FAILED');

-- CreateEnum
CREATE TYPE "OrderSource" AS ENUM ('NORMAL', 'PRESCRIPTION');

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "authorizedByUserId" TEXT,
ADD COLUMN     "prescriptionRequestId" TEXT,
ADD COLUMN     "source" "OrderSource" NOT NULL DEFAULT 'NORMAL';

-- AlterTable
ALTER TABLE "PrescriptionRequest" ADD COLUMN     "acceptedAt" TIMESTAMP(3),
ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "offerPreparedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedByUserId" TEXT;

-- AlterTable
ALTER TABLE "PrescriptionRequestItem" ADD COLUMN     "dosage" TEXT,
ADD COLUMN     "durationUnit" "MedicationDurationUnit",
ADD COLUMN     "durationValue" INTEGER,
ADD COLUMN     "frequency" "MedicationFrequency",
ADD COLUMN     "instructions" TEXT,
ADD COLUMN     "reminderTimes" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "MedicationSchedule" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "prescriptionRequestItemId" TEXT NOT NULL,
    "medicineName" TEXT NOT NULL,
    "dosage" TEXT NOT NULL,
    "frequency" "MedicationFrequency" NOT NULL,
    "instructions" TEXT,
    "reminderTimes" TEXT[],
    "durationValue" INTEGER NOT NULL,
    "durationUnit" "MedicationDurationUnit" NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Africa/Addis_Ababa',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MedicationSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MedicationReminder" (
    "id" TEXT NOT NULL,
    "scheduleId" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "status" "MedicationReminderStatus" NOT NULL DEFAULT 'PENDING',
    "sentAt" TIMESTAMP(3),
    "takenAt" TIMESTAMP(3),
    "skippedAt" TIMESTAMP(3),
    "failureReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MedicationReminder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MedicationSchedule_prescriptionRequestItemId_key" ON "MedicationSchedule"("prescriptionRequestItemId");

-- CreateIndex
CREATE INDEX "MedicationSchedule_patientId_isActive_idx" ON "MedicationSchedule"("patientId", "isActive");

-- CreateIndex
CREATE INDEX "MedicationSchedule_endDate_isActive_idx" ON "MedicationSchedule"("endDate", "isActive");

-- CreateIndex
CREATE INDEX "MedicationReminder_status_scheduledAt_idx" ON "MedicationReminder"("status", "scheduledAt");

-- CreateIndex
CREATE INDEX "MedicationReminder_scheduleId_scheduledAt_idx" ON "MedicationReminder"("scheduleId", "scheduledAt");

-- CreateIndex
CREATE UNIQUE INDEX "MedicationReminder_scheduleId_scheduledAt_key" ON "MedicationReminder"("scheduleId", "scheduledAt");

-- CreateIndex
CREATE INDEX "Medicine_name_idx" ON "Medicine"("name");

-- CreateIndex
CREATE INDEX "Medicine_genericName_idx" ON "Medicine"("genericName");

-- CreateIndex
CREATE INDEX "Medicine_isActive_idx" ON "Medicine"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Order_prescriptionRequestId_key" ON "Order"("prescriptionRequestId");

-- CreateIndex
CREATE INDEX "Order_source_idx" ON "Order"("source");

-- CreateIndex
CREATE INDEX "PharmacyMedicine_isAvailable_idx" ON "PharmacyMedicine"("isAvailable");

-- CreateIndex
CREATE INDEX "PrescriptionRequest_reviewedByUserId_idx" ON "PrescriptionRequest"("reviewedByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "PrescriptionRequestItem_prescriptionRequestId_pharmacyMedic_key" ON "PrescriptionRequestItem"("prescriptionRequestId", "pharmacyMedicineId");

-- AddForeignKey
ALTER TABLE "MedicationSchedule" ADD CONSTRAINT "MedicationSchedule_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "PatientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicationSchedule" ADD CONSTRAINT "MedicationSchedule_prescriptionRequestItemId_fkey" FOREIGN KEY ("prescriptionRequestItemId") REFERENCES "PrescriptionRequestItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicationReminder" ADD CONSTRAINT "MedicationReminder_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "MedicationSchedule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_prescriptionRequestId_fkey" FOREIGN KEY ("prescriptionRequestId") REFERENCES "PrescriptionRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
