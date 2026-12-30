import { prisma } from "../../db.js";
import { HttpError } from "../../shared/errors.js";
import { logActivity } from "../activity/service.js";
import type {
  followUpCreateSchema,
  followUpListQuerySchema,
  followUpRescheduleSchema,
  followUpUpdateSchema
} from "./schemas.js";
import type { z } from "zod";

type FollowUpCreate = z.infer<typeof followUpCreateSchema>;
type FollowUpUpdate = z.infer<typeof followUpUpdateSchema>;
type FollowUpQuery = z.infer<typeof followUpListQuerySchema>;
type FollowUpReschedule = z.infer<typeof followUpRescheduleSchema>;

const includeRelations = {
  company: { select: { id: true, name: true, industry: true, location: true } },
  person: { select: { id: true, name: true, designation: true, email: true, phone: true } }
};

function dayRange(date = new Date()) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

function viewWhere(view: FollowUpQuery["view"]) {
  const { start, end } = dayRange();
  if (view === "today") return { status: "pending" as const, dueDate: { gte: start, lte: end } };
  if (view === "overdue") return { status: "pending" as const, dueDate: { lt: start } };
  if (view === "upcoming") return { status: "pending" as const, dueDate: { gt: end } };
  if (view === "completed") return { status: "completed" as const };
  return {};
}

export async function listFollowUps(query: FollowUpQuery) {
  return prisma.followUp.findMany({
    where: {
      ...viewWhere(query.view),
      priority: query.priority,
      companyId: query.companyId,
      personId: query.personId
    },
    include: includeRelations,
    orderBy: [{ dueDate: "asc" }, { priority: "desc" }]
  });
}

export async function createFollowUp(data: FollowUpCreate) {
  if (data.personId && !await prisma.person.findFirst({where: {id: data.personId, companyId: data.companyId, isArchived: false}})) {
    throw new HttpError(400, "Contact must belong to the selected company.");
  }
  const followUp = await prisma.followUp.create({ data, include: includeRelations });
  await logActivity({
    type: "follow_up_created",
    title: `Follow-up created: ${followUp.actionRequired}`,
    companyId: followUp.companyId,
    personId: followUp.personId ?? undefined,
    interactionId: followUp.interactionId ?? undefined,
    followUpId: followUp.id
  });
  return followUp;
}

export async function getFollowUp(id: string) {
  const followUp = await prisma.followUp.findUnique({ where: { id }, include: includeRelations });
  if (!followUp) throw new HttpError(404, "Follow-up not found");
  return followUp;
}

export async function updateFollowUp(id: string, data: FollowUpUpdate) {
  const current = await getFollowUp(id);
  if (data.personId && !await prisma.person.findFirst({where: {id: data.personId, companyId: current.companyId, isArchived: false}})) {
    throw new HttpError(400, "Contact must belong to the selected company.");
  }
  const followUp = await prisma.followUp.update({ where: { id }, data: {
    ...data, completedAt: data.status === "completed" ? current.completedAt ?? new Date() : data.status ? null : undefined
  }, include: includeRelations });
  await logActivity({
    type: "follow_up_updated",
    title: `Follow-up updated: ${followUp.actionRequired}`,
    description: current.dueDate.getTime() !== followUp.dueDate.getTime() ? `Rescheduled from ${current.dueDate.toISOString()} to ${followUp.dueDate.toISOString()}` : followUp.notes ?? undefined,
    companyId: followUp.companyId,
    personId: followUp.personId ?? undefined,
    followUpId: followUp.id
  });
  return followUp;
}

export async function completeFollowUp(id: string) {
  const followUp = await prisma.followUp.update({
    where: { id },
    data: { status: "completed", completedAt: new Date() },
    include: includeRelations
  });
  await logActivity({
    type: "follow_up_completed",
    title: `Follow-up completed: ${followUp.actionRequired}`,
    companyId: followUp.companyId,
    personId: followUp.personId ?? undefined,
    followUpId: followUp.id
  });
  return followUp;
}

export async function rescheduleFollowUp(id: string, data: FollowUpReschedule) {
  return updateFollowUp(id, { dueDate: data.dueDate, status: "pending" });
}

export async function cancelFollowUp(id: string) {
  const followUp = await prisma.followUp.update({
    where: { id },
    data: { status: "cancelled" },
    include: includeRelations
  });
  await logActivity({
    type: "follow_up_cancelled",
    title: `Follow-up cancelled: ${followUp.actionRequired}`,
    companyId: followUp.companyId,
    personId: followUp.personId ?? undefined,
    followUpId: followUp.id
  });
  return followUp;
}
