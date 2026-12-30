-- Preserve the existing primary phone while allowing additional numbers.
ALTER TABLE "Person" ADD COLUMN IF NOT EXISTS "phoneNumbers" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "ProspectQueueItem" ADD COLUMN IF NOT EXISTS "phoneNumbers" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

UPDATE "Person" SET "phoneNumbers" = ARRAY["phone"]
WHERE "phone" IS NOT NULL AND BTRIM("phone") <> '' AND CARDINALITY("phoneNumbers") = 0;

UPDATE "ProspectQueueItem" SET "phoneNumbers" = ARRAY["phone"]
WHERE "phone" IS NOT NULL AND BTRIM("phone") <> '' AND CARDINALITY("phoneNumbers") = 0;

