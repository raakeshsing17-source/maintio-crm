-- AlterTable
ALTER TABLE "ProspectQueueItem" ADD COLUMN IF NOT EXISTS "selectedForDate" TIMESTAMP(3);
ALTER TABLE "ProspectQueueItem" ADD COLUMN IF NOT EXISTS "selectedAt" TIMESTAMP(3);
ALTER TABLE "ProspectQueueItem" ADD COLUMN IF NOT EXISTS "selectedOrder" INTEGER;
ALTER TABLE "ProspectQueueItem" ADD COLUMN IF NOT EXISTS "callLaterAt" TIMESTAMP(3);
ALTER TABLE "ProspectQueueItem" ADD COLUMN IF NOT EXISTS "duplicateType" TEXT;
ALTER TABLE "ProspectQueueItem" ADD COLUMN IF NOT EXISTS "duplicateId" TEXT;
ALTER TABLE "ProspectQueueItem" ADD COLUMN IF NOT EXISTS "duplicateReason" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProspectQueueItem_selectedForDate_idx" ON "ProspectQueueItem"("selectedForDate");
CREATE INDEX IF NOT EXISTS "ProspectQueueItem_callLaterAt_idx" ON "ProspectQueueItem"("callLaterAt");
