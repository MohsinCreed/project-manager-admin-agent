/*
  Warnings:

  - You are about to drop the column `agent` on the `UseCase` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "UseCase" DROP COLUMN "agent";

-- DropEnum
DROP TYPE "AgentType";
