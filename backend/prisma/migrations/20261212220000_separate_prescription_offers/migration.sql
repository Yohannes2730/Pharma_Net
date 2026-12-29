-- Add an explicit patient-confirmed state for prescription offers.
ALTER TYPE "PrescriptionRequestStatus" ADD VALUE 'CONFIRMED';

ALTER TABLE "PrescriptionRequest"
ADD COLUMN "patientConfirmedAt" TIMESTAMP(3);

CREATE TABLE "PrescriptionRequestItem" (
    "id" TEXT NOT NULL,
    "prescriptionRequestId" TEXT NOT NULL,
    "pharmacyMedicineId" TEXT NOT NULL,
    "medicineName" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" DECIMAL(10,2) NOT NULL,
    "totalPrice" DECIMAL(10,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrescriptionRequestItem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PrescriptionRequestItem_prescriptionRequestId_idx"
ON "PrescriptionRequestItem"("prescriptionRequestId");

CREATE INDEX "PrescriptionRequestItem_pharmacyMedicineId_idx"
ON "PrescriptionRequestItem"("pharmacyMedicineId");

ALTER TABLE "PrescriptionRequestItem"
ADD CONSTRAINT "PrescriptionRequestItem_prescriptionRequestId_fkey"
FOREIGN KEY ("prescriptionRequestId") REFERENCES "PrescriptionRequest"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PrescriptionRequestItem"
ADD CONSTRAINT "PrescriptionRequestItem_pharmacyMedicineId_fkey"
FOREIGN KEY ("pharmacyMedicineId") REFERENCES "PharmacyMedicine"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
