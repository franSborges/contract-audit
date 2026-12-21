-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('AUDITOR', 'READER');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "regionalCode" TEXT NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_regionalCode_fkey" FOREIGN KEY ("regionalCode") REFERENCES "Regional"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
