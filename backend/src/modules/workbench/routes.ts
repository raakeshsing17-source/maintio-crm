import { Router } from "express";
import { prisma } from "../../db.js";
import { asyncHandler } from "../../shared/async-handler.js";

const actionInclude = {
  company: { select: { id: true, name: true, industry: true, location: true } },
  person: { select: { id: true, name: true, designation: true } }
};

const statuses = ["queued", "selected_today", "working", "need_phone", "wrong_contact", "call_later", "contacted", "converted", "skipped"] as const;

function dayRange(date = new Date()) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

function toNumber(value: bigint | number | null | undefined) {
  return Number(value ?? 0);
}

export const workbenchRouter = Router();

workbenchRouter.get(
  "/daily",
  asyncHandler(async (_req, res) => {
    const { start, end } = dayRange();
    const [todayFollowUps, overdueFollowUps, prospectBatch, queueSummaryRows, todayRows, sevenDayRows] = await Promise.all([
      prisma.followUp.findMany({
        where: { status: "pending", dueDate: { gte: start, lte: end } },
        include: actionInclude,
        orderBy: [{ priority: "desc" }, { dueDate: "asc" }]
      }),
      prisma.followUp.findMany({
        where: { status: "pending", dueDate: { lt: start } },
        include: actionInclude,
        orderBy: [{ dueDate: "asc" }, { priority: "desc" }],
        take: 20
      }),
      prisma.$queryRaw<any[]>`
        SELECT * FROM "ProspectQueueItem"
        WHERE "companyId" IS NULL
          AND "status" IN ('selected_today', 'working', 'queued', 'need_phone', 'call_later')
          AND ("selectedForDate"::date = CURRENT_DATE OR "selectedForDate" IS NULL)
        ORDER BY CASE "status" WHEN 'selected_today' THEN 1 WHEN 'working' THEN 2 WHEN 'queued' THEN 3 WHEN 'need_phone' THEN 4 ELSE 5 END,
          "selectedOrder" ASC NULLS LAST,
          "createdAt" ASC
        LIMIT 20
      `,
      prisma.$queryRaw<Array<{ status: string; count: bigint }>>`SELECT "status", COUNT(*)::bigint AS count FROM "ProspectQueueItem" WHERE "companyId" IS NULL GROUP BY "status"`,
      prisma.$queryRaw<Array<{ status: string; count: bigint }>>`
        SELECT "status", COUNT(*)::bigint AS count
        FROM "ProspectQueueItem"
        WHERE COALESCE("workedAt", "updatedAt")::date = CURRENT_DATE
          AND "status" IN ('working', 'need_phone', 'wrong_contact', 'call_later', 'contacted', 'converted', 'skipped')
        GROUP BY "status"
      `,
      prisma.$queryRaw<Array<{ day: Date; worked: bigint; contacted: bigint; converted: bigint }>>`
        SELECT COALESCE("workedAt", "updatedAt")::date AS day,
          COUNT(*)::bigint AS worked,
          COUNT(*) FILTER (WHERE "status" = 'contacted')::bigint AS contacted,
          COUNT(*) FILTER (WHERE "status" = 'converted')::bigint AS converted
        FROM "ProspectQueueItem"
        WHERE COALESCE("workedAt", "updatedAt") >= CURRENT_DATE - INTERVAL '6 days'
          AND "status" IN ('working', 'need_phone', 'wrong_contact', 'call_later', 'contacted', 'converted', 'skipped')
        GROUP BY day
        ORDER BY day DESC
      `
    ]);
    const queueSummary = Object.fromEntries(statuses.map((status) => [status, 0]));
    queueSummaryRows.forEach((row) => { queueSummary[row.status] = toNumber(row.count); });
    const todayByStatus = Object.fromEntries(statuses.map((status) => [status, 0]));
    todayRows.forEach((row) => { todayByStatus[row.status] = toNumber(row.count); });
    const workedTotal = sevenDayRows.reduce((total, row) => total + toNumber(row.worked), 0);
    const contactedTotal = sevenDayRows.reduce((total, row) => total + toNumber(row.contacted), 0);
    const convertedTotal = sevenDayRows.reduce((total, row) => total + toNumber(row.converted), 0);

    res.json({
      todayFollowUps,
      overdueFollowUps,
      prospectBatch,
      queueSummary,
      prospectProductivity: {
        todayByStatus,
        last7Days: sevenDayRows.map((row) => ({ day: row.day, worked: toNumber(row.worked), contacted: toNumber(row.contacted), converted: toNumber(row.converted) })),
        rates: {
          workedTotal,
          contactRate: workedTotal ? Math.round((contactedTotal / workedTotal) * 100) : 0,
          conversionRate: workedTotal ? Math.round((convertedTotal / workedTotal) * 100) : 0
        }
      }
    });
  })
);
