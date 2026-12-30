-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "CommunicationProvider" AS ENUM ('whatsapp', 'telegram', 'email');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "CommunicationDirection" AS ENUM ('outbound', 'inbound');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "CommunicationStatus" AS ENUM ('draft', 'dry_run', 'queued', 'sent', 'delivered', 'received', 'failed');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- AlterEnum
ALTER TYPE "ActivityType" ADD VALUE IF NOT EXISTS 'communication_message_sent';
ALTER TYPE "ActivityType" ADD VALUE IF NOT EXISTS 'communication_message_received';

-- CreateTable
CREATE TABLE IF NOT EXISTS "CommunicationMessage" (
    "id" TEXT NOT NULL,
    "provider" "CommunicationProvider" NOT NULL,
    "direction" "CommunicationDirection" NOT NULL,
    "status" "CommunicationStatus" NOT NULL DEFAULT 'queued',
    "to" TEXT,
    "from" TEXT,
    "subject" TEXT,
    "body" TEXT NOT NULL,
    "providerMessageId" TEXT,
    "providerPayload" JSONB,
    "errorMessage" TEXT,
    "companyId" TEXT,
    "personId" TEXT,
    "sentAt" TIMESTAMP(3),
    "receivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CommunicationMessage_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "CommunicationMessage" ADD CONSTRAINT "CommunicationMessage_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "CommunicationMessage" ADD CONSTRAINT "CommunicationMessage_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CommunicationMessage_provider_idx" ON "CommunicationMessage"("provider");
CREATE INDEX IF NOT EXISTS "CommunicationMessage_direction_idx" ON "CommunicationMessage"("direction");
CREATE INDEX IF NOT EXISTS "CommunicationMessage_status_idx" ON "CommunicationMessage"("status");
CREATE INDEX IF NOT EXISTS "CommunicationMessage_companyId_idx" ON "CommunicationMessage"("companyId");
CREATE INDEX IF NOT EXISTS "CommunicationMessage_personId_idx" ON "CommunicationMessage"("personId");
CREATE INDEX IF NOT EXISTS "CommunicationMessage_createdAt_idx" ON "CommunicationMessage"("createdAt");
CREATE INDEX IF NOT EXISTS "CommunicationMessage_providerMessageId_idx" ON "CommunicationMessage"("providerMessageId");

