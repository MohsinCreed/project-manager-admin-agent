-- CreateEnum
CREATE TYPE "CustomerStatus" AS ENUM ('prospect', 'demoed', 'piloting', 'live', 'on_hold');

-- AlterTable
ALTER TABLE "Customer" DROP COLUMN "contractStatus",
DROP COLUMN "owner",
DROP COLUMN "pilotStage",
DROP COLUMN "tier",
ADD COLUMN     "status" "CustomerStatus" NOT NULL DEFAULT 'prospect';
