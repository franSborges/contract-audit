-- CreateEnum
CREATE TYPE "DecisionAction" AS ENUM ('CONFIRM', 'REJECT');

-- CreateTable
CREATE TABLE "AuditDecision" (
    "contractId" TEXT NOT NULL,
    "measurementId" TEXT NOT NULL,
    "regionalCode" TEXT NOT NULL,
    "action" "DecisionAction" NOT NULL,
    "reasonCode" TEXT,
    "comment" TEXT,
    "decidedBy" TEXT NOT NULL,
    "decidedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL,
    "sourceId" TEXT NOT NULL,
    "expectedCents" DECIMAL(20,0) NOT NULL,
    "billedCents" DECIMAL(20,0) NOT NULL,
    "differenceCents" DECIMAL(20,0) NOT NULL,

    CONSTRAINT "AuditDecision_pkey" PRIMARY KEY ("contractId","measurementId")
);

-- CreateIndex
CREATE INDEX "AuditDecision_regionalCode_idx" ON "AuditDecision"("regionalCode");

-- AddForeignKey
ALTER TABLE "AuditDecision" ADD CONSTRAINT "AuditDecision_contractId_measurementId_fkey" FOREIGN KEY ("contractId", "measurementId") REFERENCES "Measurement"("contractId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditDecision" ADD CONSTRAINT "AuditDecision_decidedBy_fkey" FOREIGN KEY ("decidedBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
