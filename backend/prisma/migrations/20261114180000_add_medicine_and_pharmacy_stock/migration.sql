-- CreateEnum
CREATE TYPE "DosageForm" AS ENUM (
    'TABLET',
    'CAPSULE',
    'SYRUP',
    'INJECTION',
    'CREAM',
    'OINTMENT',
    'DROPS',
    'INHALER',
    'POWDER',
    'OTHER'
);

-- CreateTable
CREATE TABLE "Medicine" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "genericName" TEXT,
    "brandName" TEXT,
    "strength" TEXT,
    "dosageForm" "DosageForm" NOT NULL,
    "manufacturer" TEXT,
    "barcode" TEXT,
    "qrCode" TEXT,
    "description" TEXT,
    "requiresPrescription" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Medicine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PharmacyMedicine" (
    "id" TEXT NOT NULL,
    "pharmacyId" TEXT NOT NULL,
    "medicineId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "sellingPrice" DECIMAL(10,2) NOT NULL,
    "expiryDate" TIMESTAMP(3),
    "batchNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PharmacyMedicine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Medicine_barcode_key" ON "Medicine"("barcode");

-- CreateIndex
CREATE UNIQUE INDEX "Medicine_qrCode_key" ON "Medicine"("qrCode");

-- CreateIndex
CREATE UNIQUE INDEX "PharmacyMedicine_pharmacyId_medicineId_batchNumber_key"
ON "PharmacyMedicine"("pharmacyId", "medicineId", "batchNumber");

-- CreateIndex
CREATE INDEX "PharmacyMedicine_pharmacyId_idx"
ON "PharmacyMedicine"("pharmacyId");

-- CreateIndex
CREATE INDEX "PharmacyMedicine_medicineId_idx"
ON "PharmacyMedicine"("medicineId");

-- AddForeignKey
ALTER TABLE "PharmacyMedicine"
ADD CONSTRAINT "PharmacyMedicine_medicineId_fkey"
FOREIGN KEY ("medicineId") REFERENCES "Medicine"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PharmacyMedicine"
ADD CONSTRAINT "PharmacyMedicine_pharmacyId_fkey"
FOREIGN KEY ("pharmacyId") REFERENCES "Pharmacy"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
