-- DropForeignKey
ALTER TABLE "Capability" DROP CONSTRAINT "Capability_followsId_fkey";

-- DropForeignKey
ALTER TABLE "Capability" DROP CONSTRAINT "Capability_useCaseId_fkey";

-- DropForeignKey
ALTER TABLE "Item" DROP CONSTRAINT "Item_linkedCapabilityId_fkey";

-- AlterTable
ALTER TABLE "Item" DROP COLUMN "linkedCapabilityId";

-- AlterTable
ALTER TABLE "UseCase" DROP COLUMN "description",
ADD COLUMN     "capabilitiesDoc" TEXT,
ADD COLUMN     "summary" TEXT,
ADD COLUMN     "useCaseNumber" TEXT;

-- DropTable
DROP TABLE "Capability";

