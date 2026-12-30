import type { ActivityType } from "@prisma/client";
import { prisma } from "../../db.js";

type ActivityInput = {
  type: ActivityType;
  title: string;
  description?: string;
  companyId?: string;
  personId?: string;
  interactionId?: string;
  followUpId?: string;
  opportunityId?: string;
};

export async function logActivity(input: ActivityInput) {
  return prisma.activity.create({ data: input });
}

export async function listActivities(filters: {
  companyId?: string;
  personId?: string;
  type?: ActivityType;
  from?: Date;
  to?: Date;
}) {
  return prisma.activity.findMany({
    where: {
      companyId: filters.companyId,
      personId: filters.personId,
      type: filters.type,
      createdAt: {
        gte: filters.from,
        lte: filters.to
      }
    },
    include: {
      interaction: { select: { date: true, notes: true, outcome: true, subject: true } },
      company: { select: { id: true, name: true } },
      person: { select: { id: true, name: true, designation: true } }
    },
    orderBy: { createdAt: "desc" },
  });
}
