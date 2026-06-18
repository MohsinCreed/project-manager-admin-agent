ALTER TYPE "FeatureStatus" RENAME TO "FeatureStatus_old";
CREATE TYPE "FeatureStatus" AS ENUM ('live', 'roadmap', 'in_development', 'cancelled');
ALTER TABLE "UseCase" ALTER COLUMN "status" TYPE "FeatureStatus" USING "status"::text::"FeatureStatus";
ALTER TABLE "Capability" ALTER COLUMN "status" TYPE "FeatureStatus" USING "status"::text::"FeatureStatus";
DROP TYPE "FeatureStatus_old";
