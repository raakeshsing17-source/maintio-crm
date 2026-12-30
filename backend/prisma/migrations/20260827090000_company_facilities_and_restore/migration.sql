-- AlterEnum
ALTER TYPE "ActivityType" ADD VALUE IF NOT EXISTS 'company_restored';
ALTER TYPE "ActivityType" ADD VALUE IF NOT EXISTS 'facility_created';
ALTER TYPE "ActivityType" ADD VALUE IF NOT EXISTS 'facility_updated';
ALTER TYPE "ActivityType" ADD VALUE IF NOT EXISTS 'person_restored';

-- AlterTable
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "parentCompanyId" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "CompanyFacility" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT,
    "implementationStatus" TEXT NOT NULL DEFAULT 'not_started',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanyFacility_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Company_parentCompanyId_idx" ON "Company"("parentCompanyId");
CREATE INDEX IF NOT EXISTS "CompanyFacility_companyId_idx" ON "CompanyFacility"("companyId");
CREATE INDEX IF NOT EXISTS "CompanyFacility_implementationStatus_idx" ON "CompanyFacility"("implementationStatus");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "Company" ADD CONSTRAINT "Company_parentCompanyId_fkey" FOREIGN KEY ("parentCompanyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "CompanyFacility" ADD CONSTRAINT "CompanyFacility_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
