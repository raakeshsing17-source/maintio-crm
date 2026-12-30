-- AlterEnum
ALTER TYPE "ActivityType" ADD VALUE IF NOT EXISTS 'prospect_queued';
ALTER TYPE "ActivityType" ADD VALUE IF NOT EXISTS 'prospect_worked';

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProspectQueueItem" (
    "id" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "contactName" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "designation" TEXT,
    "industry" TEXT,
    "location" TEXT,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "workedAt" TIMESTAMP(3),
    "companyId" TEXT,
    "personId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProspectQueueItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProspectQueueItem_status_idx" ON "ProspectQueueItem"("status");
CREATE INDEX IF NOT EXISTS "ProspectQueueItem_companyName_idx" ON "ProspectQueueItem"("companyName");
CREATE INDEX IF NOT EXISTS "ProspectQueueItem_createdAt_idx" ON "ProspectQueueItem"("createdAt");
