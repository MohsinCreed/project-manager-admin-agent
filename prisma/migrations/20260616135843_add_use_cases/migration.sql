/*
  Warnings:

  - You are about to drop the column `agent` on the `Capability` table. All the data in the column will be lost.
  - Changed the type of `status` on the `Capability` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "FeatureStatus" AS ENUM ('live', 'beta', 'roadmap', 'in_development', 'cancelled');

-- AlterTable
ALTER TABLE "Capability" DROP COLUMN "agent",
ADD COLUMN     "useCaseId" TEXT,
DROP COLUMN "status",
ADD COLUMN     "status" "FeatureStatus" NOT NULL;

-- DropEnum
DROP TYPE "CapabilityStatus";

-- CreateTable
CREATE TABLE "UseCase" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "agent" "AgentType" NOT NULL,
    "description" TEXT NOT NULL,
    "status" "FeatureStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UseCase_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Capability" ADD CONSTRAINT "Capability_useCaseId_fkey" FOREIGN KEY ("useCaseId") REFERENCES "UseCase"("id") ON DELETE SET NULL ON UPDATE CASCADE;
