-- CreateTable
CREATE TABLE "Regional" (
    "code" TEXT NOT NULL,

    CONSTRAINT "Regional_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "Contract" (
    "id" TEXT NOT NULL,
    "categoryCode" TEXT NOT NULL,
    "regionalCode" TEXT NOT NULL,
    "originalStart" DATE NOT NULL,
    "originalEnd" DATE NOT NULL,
    "initialCeiling" DECIMAL(18,2) NOT NULL,

    CONSTRAINT "Contract_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Contract_regionalCode_idx" ON "Contract"("regionalCode");

-- AddForeignKey
ALTER TABLE "Contract" ADD CONSTRAINT "Contract_regionalCode_fkey" FOREIGN KEY ("regionalCode") REFERENCES "Regional"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
