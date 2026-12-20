-- CreateEnum
CREATE TYPE "MovementType" AS ENUM ('FATURA', 'ESTORNO');

-- CreateTable
CREATE TABLE "Measurement" (
    "id" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "itemCode" TEXT NOT NULL,
    "executedAt" DATE NOT NULL,
    "approvedAt" DATE,
    "quantity" DECIMAL(18,4) NOT NULL,
    "slaPercent" DECIMAL(5,2) NOT NULL,

    CONSTRAINT "Measurement_pkey" PRIMARY KEY ("contractId","id")
);

-- CreateTable
CREATE TABLE "InvoiceMovement" (
    "id" TEXT NOT NULL,
    "miroNumber" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "measurementId" TEXT,
    "type" "MovementType" NOT NULL,
    "issuedAt" DATE NOT NULL,
    "billedQuantity" DECIMAL(18,4) NOT NULL,
    "billedUnitPrice" DECIMAL(18,2) NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,

    CONSTRAINT "InvoiceMovement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Measurement_contractId_executedAt_idx" ON "Measurement"("contractId", "executedAt");

-- CreateIndex
CREATE INDEX "InvoiceMovement_contractId_measurementId_idx" ON "InvoiceMovement"("contractId", "measurementId");

-- CreateIndex
CREATE INDEX "InvoiceMovement_miroNumber_idx" ON "InvoiceMovement"("miroNumber");

-- AddForeignKey
ALTER TABLE "Measurement" ADD CONSTRAINT "Measurement_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "Contract"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceMovement" ADD CONSTRAINT "InvoiceMovement_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "Contract"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceMovement" ADD CONSTRAINT "InvoiceMovement_contractId_measurementId_fkey" FOREIGN KEY ("contractId", "measurementId") REFERENCES "Measurement"("contractId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
