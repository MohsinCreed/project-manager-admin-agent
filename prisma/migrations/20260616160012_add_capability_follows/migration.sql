-- AlterTable
ALTER TABLE "Capability" ADD COLUMN     "followsId" TEXT;

-- AddForeignKey
ALTER TABLE "Capability" ADD CONSTRAINT "Capability_followsId_fkey" FOREIGN KEY ("followsId") REFERENCES "Capability"("id") ON DELETE SET NULL ON UPDATE CASCADE;
