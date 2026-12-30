import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../db.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { HttpError } from "../../shared/errors.js";
import { getParam } from "../../shared/params.js";

const statuses = ["queued", "selected_today", "working", "need_phone", "wrong_contact", "call_later", "contacted", "converted", "skipped"] as const;

const rowSchema = z.object({
  company: z.string().trim().min(1).max(300),
  name: z.string().trim().max(300).default(""),
  email: z.union([z.string().email(), z.literal("")]).default(""),
  phone: z.string().max(100).default(""),
  designation: z.string().max(300).default(""),
  industry: z.string().max(300).default(""),
  location: z.string().max(300).default(""),
  notes: z.string().max(10000).default("")
});

const importSchema = z.object({
  filename: z.string().max(300).optional().default(""),
  fileType: z.enum(["xlsx", "csv", "manual"]).optional().default("xlsx"),
  source: z.string().max(120).optional().default("manual_upload"),
  rows: z.array(rowSchema).min(1).max(1000),
  preview: z.boolean().default(true),
  approvedDuplicateRows: z.array(z.number().int().min(2)).optional().default([])
});

const listQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: z.enum(statuses).optional(),
  batch: z.enum(["today"]).optional()
});

const workSchema = z.object({
  companyName: z.string().trim().min(1).max(300),
  contactName: z.string().trim().max(300).optional().default(""),
  email: z.union([z.string().email(), z.literal("")]).optional().default(""),
  phone: z.string().max(100).optional().default(""),
  phoneNumbers: z.array(z.string().trim().min(1).max(100)).max(10).optional().default([]),
  designation: z.string().max(300).optional().default(""),
  industry: z.string().max(300).optional().default(""),
  location: z.string().max(300).optional().default(""),
  notes: z.string().max(10000).optional().default(""),
  interactionType: z.enum(["phone_call", "whatsapp", "email", "linkedin", "meeting", "other"]).default("phone_call"),
  interactionSubject: z.string().trim().max(300).optional().default(""),
  interactionNotes: z.string().max(10000).optional().default(""),
  outcome: z.string().max(1000).optional().default(""),
  nextAction: z.string().trim().max(500).optional().default(""),
  nextActionDate: z.string().optional().default(""),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  status: z.enum(["selected_today", "working", "need_phone", "wrong_contact", "call_later", "contacted", "converted", "skipped"]).default("contacted"),
  promoteToCrm: z.boolean().optional().default(false)
});

function toNumber(value: bigint | number | null | undefined) {
  return Number(value ?? 0);
}


async function buildImportPreview(rows: z.infer<typeof rowSchema>[]) {
  const companyCounts = new Map<string, number>();
  const emailCounts = new Map<string, number>();
  const phoneCounts = new Map<string, number>();

  rows.forEach((row) => {
    const companyKey = row.company.trim().toLowerCase();
    const emailKey = row.email.trim().toLowerCase();
    const phoneKey = row.phone.replace(/\D/g, "");
    companyCounts.set(companyKey, (companyCounts.get(companyKey) ?? 0) + 1);
    if (emailKey) emailCounts.set(emailKey, (emailCounts.get(emailKey) ?? 0) + 1);
    if (phoneKey) phoneCounts.set(phoneKey, (phoneCounts.get(phoneKey) ?? 0) + 1);
  });

  const [queueRows, companies, people] = await Promise.all([
    prisma.$queryRaw<Array<{ id: string; companyName: string; email: string | null; phone: string | null; status: string }>>`SELECT "id", "companyName", "email", "phone", "status" FROM "ProspectQueueItem" WHERE "companyId" IS NULL AND "status" IN ('queued', 'selected_today', 'working', 'need_phone', 'call_later')`,
    prisma.company.findMany({ select: { id: true, name: true } }),
    prisma.person.findMany({ select: { id: true, email: true, phone: true, name: true, company: { select: { name: true } } } })
  ]);

  return rows.map((row, index) => {
    const companyKey = row.company.trim().toLowerCase();
    const emailKey = row.email.trim().toLowerCase();
    const phoneKey = row.phone.replace(/\D/g, "");
    const fileDuplicate = (companyCounts.get(companyKey) ?? 0) > 1 || (emailKey && (emailCounts.get(emailKey) ?? 0) > 1) || (phoneKey && (phoneCounts.get(phoneKey) ?? 0) > 1);
    const queueDuplicate = queueRows.find((item) => item.companyName.toLowerCase() === companyKey || (emailKey && item.email?.toLowerCase() === emailKey) || (phoneKey && item.phone?.replace(/\D/g, "") === phoneKey));
    const companyDuplicate = companies.find((company) => company.name.toLowerCase() === companyKey);
    const personDuplicate = people.find((person) => (emailKey && person.email?.toLowerCase() === emailKey) || (phoneKey && person.phone?.replace(/\D/g, "") === phoneKey));
    const duplicate = fileDuplicate
      ? { scope: "file", id: null, reason: "Repeated company/email/phone in this upload" }
      : queueDuplicate
        ? { scope: "queue", id: queueDuplicate.id, reason: `Already in queue as ${queueDuplicate.status}` }
        : companyDuplicate
          ? { scope: "crm_company", id: companyDuplicate.id, reason: "Company already exists in CRM" }
          : personDuplicate
            ? { scope: "crm_person", id: personDuplicate.id, reason: `Contact already exists${personDuplicate.company?.name ? ` at ${personDuplicate.company.name}` : ""}` }
            : undefined;

    return {
      row: index + 2,
      company: row.company,
      name: row.name,
      action: duplicate ? "review" : "queue",
      duplicate,
      status: duplicate ? duplicate.reason : "Ready for prospect queue"
    };
  });
}

export const importsRouter = Router();

importsRouter.get("/batches", asyncHandler(async (_req, res) => {
  const batches = await prisma.$queryRaw<any[]>`
    SELECT b.*, COUNT(q."id")::int AS "currentQueueCount"
    FROM "ImportBatch" b
    LEFT JOIN "ProspectQueueItem" q ON q."importBatchId" = b."id" AND q."companyId" IS NULL
    GROUP BY b."id"
    ORDER BY b."createdAt" DESC
    LIMIT 30
  `;
  res.json({ batches });
}));

importsRouter.get("/analytics", asyncHandler(async (_req, res) => {
  const [summaryRows, todayRows, sevenDayRows, duplicateRows, latestBatches] = await Promise.all([
    prisma.$queryRaw<Array<{ status: string; count: bigint }>>`SELECT "status", COUNT(*)::bigint AS count FROM "ProspectQueueItem" WHERE "companyId" IS NULL GROUP BY "status"`,
    prisma.$queryRaw<Array<{ status: string; count: bigint }>>`SELECT "status", COUNT(*)::bigint AS count FROM "ProspectQueueItem" WHERE COALESCE("workedAt", "updatedAt")::date = CURRENT_DATE GROUP BY "status"`,
    prisma.$queryRaw<Array<{ day: Date; worked: bigint; contacted: bigint; converted: bigint; need_phone: bigint; wrong_contact: bigint; call_later: bigint }>>`
      SELECT COALESCE("workedAt", "updatedAt")::date AS day,
        COUNT(*)::bigint AS worked,
        COUNT(*) FILTER (WHERE "status" = 'contacted')::bigint AS contacted,
        COUNT(*) FILTER (WHERE "status" = 'converted')::bigint AS converted,
        COUNT(*) FILTER (WHERE "status" = 'need_phone')::bigint AS need_phone,
        COUNT(*) FILTER (WHERE "status" = 'wrong_contact')::bigint AS wrong_contact,
        COUNT(*) FILTER (WHERE "status" = 'call_later')::bigint AS call_later
      FROM "ProspectQueueItem"
      WHERE COALESCE("workedAt", "updatedAt") >= CURRENT_DATE - INTERVAL '6 days'
        AND "status" IN ('working', 'need_phone', 'wrong_contact', 'call_later', 'contacted', 'converted', 'skipped')
      GROUP BY day
      ORDER BY day DESC
    `,
    prisma.$queryRaw<Array<{ duplicateType: string | null; count: bigint }>>`
      SELECT COALESCE("duplicateType", 'none') AS "duplicateType", COUNT(*)::bigint AS count
      FROM "ProspectQueueItem"
      WHERE "companyId" IS NULL
      GROUP BY COALESCE("duplicateType", 'none')
    `,
    prisma.$queryRaw<any[]>`
      SELECT b.*, COUNT(q."id")::int AS "currentQueueCount"
      FROM "ImportBatch" b
      LEFT JOIN "ProspectQueueItem" q ON q."importBatchId" = b."id" AND q."companyId" IS NULL
      GROUP BY b."id"
      ORDER BY b."createdAt" DESC
      LIMIT 5
    `
  ]);
  const summary = Object.fromEntries(statuses.map((status) => [status, 0]));
  summaryRows.forEach((row) => { summary[row.status] = toNumber(row.count); });
  const todayByStatus = Object.fromEntries(statuses.map((status) => [status, 0]));
  todayRows.forEach((row) => { todayByStatus[row.status] = toNumber(row.count); });
  const workedTotal = sevenDayRows.reduce((total, row) => total + toNumber(row.worked), 0);
  const contactedTotal = sevenDayRows.reduce((total, row) => total + toNumber(row.contacted), 0);
  const convertedTotal = sevenDayRows.reduce((total, row) => total + toNumber(row.converted), 0);
  const duplicateSummary = Object.fromEntries(duplicateRows.map((row) => [row.duplicateType ?? "none", toNumber(row.count)]));

  res.json({
    summary,
    todayByStatus,
    last7Days: sevenDayRows.map((row) => ({
      day: row.day,
      worked: toNumber(row.worked),
      contacted: toNumber(row.contacted),
      converted: toNumber(row.converted),
      needPhone: toNumber(row.need_phone),
      wrongContact: toNumber(row.wrong_contact),
      callLater: toNumber(row.call_later)
    })),
    duplicateSummary,
    latestBatches,
    rates: {
      contactRate: workedTotal ? Math.round((contactedTotal / workedTotal) * 100) : 0,
      conversionRate: workedTotal ? Math.round((convertedTotal / workedTotal) * 100) : 0,
      workedTotal
    }
  });
}));

importsRouter.get("/queue", asyncHandler(async (req, res) => {
  const query = listQuerySchema.parse(req.query);
  const search = query.search ? `%${query.search}%` : undefined;
  const items = await prisma.$queryRaw<any[]>`
    SELECT * FROM "ProspectQueueItem"
    WHERE "companyId" IS NULL
      AND (${query.status}::text IS NULL OR "status" = ${query.status})
      AND (${query.batch}::text IS NULL OR "selectedForDate"::date = CURRENT_DATE OR "batchDate"::date = CURRENT_DATE)
      AND (${search}::text IS NULL OR "companyName" ILIKE ${search} OR COALESCE("contactName", '') ILIKE ${search} OR COALESCE("location", '') ILIKE ${search})
    ORDER BY
      CASE "status" WHEN 'selected_today' THEN 1 WHEN 'working' THEN 2 WHEN 'queued' THEN 3 WHEN 'need_phone' THEN 4 WHEN 'call_later' THEN 5 WHEN 'wrong_contact' THEN 6 WHEN 'contacted' THEN 7 WHEN 'converted' THEN 8 ELSE 9 END,
      "selectedOrder" ASC NULLS LAST,
      "createdAt" ASC
    LIMIT 300
  `;
  const summaryRows = await prisma.$queryRaw<Array<{ status: string; count: bigint }>>`SELECT "status", COUNT(*)::bigint AS count FROM "ProspectQueueItem" WHERE "companyId" IS NULL GROUP BY "status"`;
  const summary: Record<string, number> = Object.fromEntries(statuses.map((status) => [status, 0]));
  summaryRows.forEach((row) => { summary[row.status] = Number(row.count); });
  res.json({ items, summary });
}));

importsRouter.post("/queue/select-today", asyncHandler(async (req, res) => {
  const limit = z.coerce.number().int().min(1).max(50).default(20).parse(req.body?.limit ?? 20);
  const rows = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "ProspectQueueItem"
    WHERE "companyId" IS NULL
      AND ("status" = 'queued' OR ("status" = 'call_later' AND ("callLaterAt" IS NULL OR "callLaterAt"::date <= CURRENT_DATE)))
      AND "selectedForDate" IS NULL
    ORDER BY "createdAt" ASC
    LIMIT ${limit}
  `;
  let order = 1;
  for (const row of rows) {
    await prisma.$executeRaw`
      UPDATE "ProspectQueueItem"
      SET "status" = 'selected_today', "selectedForDate" = CURRENT_DATE, "selectedAt" = NOW(), "selectedOrder" = ${order}, "updatedAt" = NOW()
      WHERE "id" = ${row.id} AND "companyId" IS NULL
    `;
    order += 1;
  }
  res.json({ selected: rows.length });
}));

importsRouter.post("/", asyncHandler(async (req, res) => {
  const { filename, fileType, preview, rows, source, approvedDuplicateRows } = importSchema.parse(req.body);
  const approvedRows = new Set(approvedDuplicateRows);
  const uniqueCompanies = new Set(rows.map((row) => row.company.trim().toLowerCase()));
  const results = await buildImportPreview(rows);
  const reviewCount = results.filter((row) => row.action === "review").length;
  if (preview) {
    res.json({
      queued: results.filter((row) => row.action === "queue").length,
      reviewCount,
      uniqueCompanies: uniqueCompanies.size,
      duplicatesInFile: rows.length - uniqueCompanies.size,
      results
    });
    return;
  }

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(7214602)`;
    const batchId = randomUUID();
    let queued = 0;
    let skipped = 0;
    await tx.$executeRaw`INSERT INTO "ImportBatch" ("id", "filename", "source", "rowCount", "queuedCount", "skippedCount") VALUES (${batchId}, ${filename || null}, ${`${source}:${fileType}`}, ${rows.length}, 0, 0)`;
    for (const [index, row] of rows.entries()) {
      const previewRow = results[index];
      const isApprovedDuplicate = previewRow.action === "review" && approvedRows.has(previewRow.row);
      if (previewRow.action !== "queue" && !isApprovedDuplicate) { skipped += 1; continue; }
      await tx.$executeRaw`
        INSERT INTO "ProspectQueueItem" ("id", "importBatchId", "source", "duplicateType", "duplicateId", "duplicateReason", "companyName", "contactName", "email", "phone", "designation", "industry", "location", "notes", "status", "updatedAt")
        VALUES (${randomUUID()}, ${batchId}, ${source || null}, ${previewRow.duplicate?.scope ?? null}, ${previewRow.duplicate?.id ?? null}, ${previewRow.duplicate?.reason ?? null}, ${row.company}, ${row.name || null}, ${row.email || null}, ${row.phone || null}, ${row.designation || null}, ${row.industry || null}, ${row.location || null}, ${row.notes || null}, 'queued', NOW())
      `;
      queued += 1;
    }
    await tx.$executeRaw`UPDATE "ImportBatch" SET "queuedCount" = ${queued}, "skippedCount" = ${skipped} WHERE "id" = ${batchId}`;
    await tx.$executeRaw`INSERT INTO "Activity" ("id", "type", "title", "description", "createdAt") VALUES (${randomUUID()}, 'prospect_queued'::"ActivityType", 'Prospects queued', ${`${queued} prospects added to the work queue. ${skipped} rows skipped after duplicate review.`}, NOW())`;
    return { batchId, queued, skipped, reviewCount, uniqueCompanies: uniqueCompanies.size, results };
  }, { timeout: 60000 });
  res.json(result);
}));

importsRouter.patch("/queue/:id/work", asyncHandler(async (req, res) => {
  const id = getParam(req, "id");
  const body = workSchema.parse(req.body);
  const phoneNumbers = [...new Set([body.phone, ...body.phoneNumbers].map((phone) => phone.trim()).filter(Boolean))];
  const primaryPhone = phoneNumbers[0] ?? "";
  const hasTask = Boolean(body.nextAction && body.nextActionDate);

  if (body.nextAction && !body.nextActionDate) {
    res.status(400).json({ message: "Add both the next action and its due date." });
    return;
  }

  const shouldPromote = body.promoteToCrm || hasTask || body.status !== "skipped";
  const effectiveStatus = body.status;

  if (!shouldPromote) {
    const callLaterAt = body.status === "call_later" && body.nextActionDate ? new Date(body.nextActionDate) : null;
    const updated = await prisma.prospectQueueItem.updateMany({ where: { id, companyId: null }, data: {
      companyName: body.companyName, contactName: body.contactName || null, email: body.email || null,
      phone: primaryPhone || null, phoneNumbers, designation: body.designation || null,
      industry: body.industry || null, location: body.location || null,
      notes: body.notes || body.interactionNotes || body.outcome || null, status: body.status, callLaterAt
    } });
    if (!updated.count) throw new HttpError(409, "This prospect has already moved to CRM or no longer exists.");
    res.json({ status: body.status, promoted: false });
    return;
  }

  const result = await prisma.$transaction(async (tx) => {
    const [queueItem] = await tx.$queryRaw<Array<{ companyId: string | null }>>`
      SELECT "companyId" FROM "ProspectQueueItem" WHERE "id" = ${id} FOR UPDATE
    `;
    if (!queueItem || queueItem.companyId) throw new HttpError(409, "This prospect has already moved to CRM or no longer exists.");
    const existingCompany = await tx.company.findFirst({ where: { name: { equals: body.companyName, mode: "insensitive" } } });
    const company = existingCompany
      ? await tx.company.update({ where: { id: existingCompany.id }, data: {
          industry: body.industry || existingCompany.industry,
          location: body.location || existingCompany.location,
          notes: body.notes || existingCompany.notes
        } })
      : await tx.company.create({ data: {
          name: body.companyName, industry: body.industry || undefined,
          location: body.location || undefined, notes: body.notes || undefined
        } });
    let personId: string | null = null;
    if (body.contactName) {
      const personFilters = [{ name: { equals: body.contactName, mode: "insensitive" as const } }, ...(body.email ? [{ email: { equals: body.email, mode: "insensitive" as const } }] : [])];
      const existingPerson = await tx.person.findFirst({ where: { companyId: company.id, OR: personFilters } });
      const mergedPhones = [...new Set([...(existingPerson?.phoneNumbers ?? []), existingPerson?.phone ?? "", ...phoneNumbers].filter(Boolean))];
      const person = existingPerson
        ? await tx.person.update({ where: { id: existingPerson.id }, data: {
            name: body.contactName, designation: body.designation || existingPerson.designation,
            email: body.email || existingPerson.email, phone: mergedPhones[0] || existingPerson.phone,
            phoneNumbers: mergedPhones, whatsapp: existingPerson.whatsapp || mergedPhones[0] || undefined,
            notes: body.notes || existingPerson.notes,
            contactStatus: body.status === "contacted" ? "contacted" : existingPerson.contactStatus
          } })
        : await tx.person.create({ data: {
            companyId: company.id, name: body.contactName, designation: body.designation || undefined,
            email: body.email || undefined, phone: primaryPhone || undefined, phoneNumbers,
            whatsapp: primaryPhone || undefined, notes: body.notes || undefined,
            contactStatus: body.status === "contacted" ? "contacted" : "new"
          } });
      personId = person.id;
    }
    let interactionId: string | null = null;
    if (body.interactionSubject || body.interactionNotes || body.outcome) {
      const interaction = await tx.interaction.create({ data: { companyId: company.id, personId, date: new Date(), type: body.interactionType, subject: body.interactionSubject || `Prospect work: ${body.companyName}`, notes: body.interactionNotes || undefined, outcome: body.outcome || undefined } });
      interactionId = interaction.id;
    }
    if (body.nextAction && body.nextActionDate) {
      await tx.followUp.create({ data: { companyId: company.id, personId, actionRequired: body.nextAction, dueDate: new Date(body.nextActionDate), priority: body.priority, status: "pending" } });
    }
    await tx.prospectQueueItem.update({ where: { id }, data: {
      companyName: body.companyName, contactName: body.contactName || null, email: body.email || null,
      phone: primaryPhone || null, phoneNumbers, designation: body.designation || null,
      industry: body.industry || null, location: body.location || null, notes: body.notes || null,
      status: effectiveStatus, workedAt: new Date(), companyId: company.id, personId
    } });
    await tx.$executeRaw`INSERT INTO "Activity" ("id", "type", "title", "description", "companyId", "personId", "interactionId", "createdAt") VALUES (${randomUUID()}, 'prospect_worked'::"ActivityType", ${`Prospect worked: ${body.companyName}`}, ${body.outcome || body.interactionNotes || body.nextAction || null}, ${company.id}, ${personId}, ${interactionId}, NOW())`;
    return { company, personId, status: effectiveStatus, promoted: true };
  }, { timeout: 60000 });
  res.json(result);
}));

