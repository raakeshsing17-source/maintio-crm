-- AlterEnum
ALTER TYPE "ActivityType" ADD VALUE IF NOT EXISTS 'data_exported';

-- CreateTable
CREATE TABLE IF NOT EXISTS "ImportBatch" (
    "id" TEXT NOT NULL,
    "filename" TEXT,
    "source" TEXT,
    "rowCount" INTEGER NOT NULL DEFAULT 0,
    "queuedCount" INTEGER NOT NULL DEFAULT 0,
    "skippedCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImportBatch_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "ProspectQueueItem" ADD COLUMN IF NOT EXISTS "importBatchId" TEXT;
ALTER TABLE "ProspectQueueItem" ADD COLUMN IF NOT EXISTS "source" TEXT;
ALTER TABLE "ProspectQueueItem" ADD COLUMN IF NOT EXISTS "batchDate" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ImportBatch_createdAt_idx" ON "ImportBatch"("createdAt");
CREATE INDEX IF NOT EXISTS "ProspectQueueItem_importBatchId_idx" ON "ProspectQueueItem"("importBatchId");
CREATE INDEX IF NOT EXISTS "ProspectQueueItem_batchDate_idx" ON "ProspectQueueItem"("batchDate");
