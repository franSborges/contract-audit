-- CreateEnum
CREATE TYPE "ContractEventType" AS ENUM ('ORIGINAL', 'PRICE_CHANGE', 'BUDGET_CHANGE', 'EXTENSION', 'SUSPENSION', 'EARLY_TERMINATION');

-- CreateTable
CREATE TABLE "Document" (
    "id" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "uploadedAt" DATE NOT NULL,
    "extractedText" TEXT NOT NULL,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("contractId","id")
);

-- CreateTable
CREATE TABLE "ContractEvent" (
    "contractId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "documentId" TEXT NOT NULL,
    "type" "ContractEventType" NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,

    CONSTRAINT "ContractEvent_pkey" PRIMARY KEY ("contractId","version")
);

-- CreateTable
CREATE TABLE "ContractPrice" (
    "sourceId" INTEGER NOT NULL,
    "contractId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "itemCode" TEXT NOT NULL,
    "unitPrice" DECIMAL(18,2) NOT NULL,
    "validFrom" DATE NOT NULL,
    "validTo" DATE,

    CONSTRAINT "ContractPrice_pkey" PRIMARY KEY ("contractId","sourceId")
);

-- CreateIndex
CREATE INDEX "ContractEvent_contractId_effectiveFrom_idx" ON "ContractEvent"("contractId", "effectiveFrom");

-- CreateIndex
CREATE UNIQUE INDEX "ContractPrice_contractId_itemCode_validFrom_version_key" ON "ContractPrice"("contractId", "itemCode", "validFrom", "version");

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "Contract"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractEvent" ADD CONSTRAINT "ContractEvent_contractId_documentId_fkey" FOREIGN KEY ("contractId", "documentId") REFERENCES "Document"("contractId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractPrice" ADD CONSTRAINT "ContractPrice_contractId_version_fkey" FOREIGN KEY ("contractId", "version") REFERENCES "ContractEvent"("contractId", "version") ON DELETE RESTRICT ON UPDATE CASCADE;
