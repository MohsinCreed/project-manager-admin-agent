-- Remap removed enum values before altering the enum
UPDATE "Item" SET type = 'feedback' WHERE type IN ('interest', 'misc');

-- Recreate ItemType enum without interest/misc, with new change_req value
CREATE TYPE "ItemType_new" AS ENUM ('feedback', 'custom_req', 'change_req');
ALTER TABLE "Item" ALTER COLUMN "type" TYPE "ItemType_new" USING ("type"::text::"ItemType_new");
DROP TYPE "ItemType";
ALTER TYPE "ItemType_new" RENAME TO "ItemType";

-- Add meta column to BusinessProcess
ALTER TABLE "BusinessProcess" ADD COLUMN "meta" JSONB;
