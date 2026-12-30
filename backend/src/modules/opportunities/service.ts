import { prisma } from "../../db.js";
import { HttpError } from "../../shared/errors.js";
import { logActivity } from "../activity/service.js";
import type {
  opportunityCreateSchema,
  opportunityListQuerySchema,
  opportunityStageSchema,
  opportunityUpdateSchema
} from "./schemas.js";
import type { z } from "zod";

type OpportunityCreate = z.infer<typeof opportunityCreateSchema>;
type OpportunityUpdate = z.infer<typeof opportunityUpdateSchema>;
type OpportunityStageUpdate = z.infer<typeof opportunityStageSchema>;
type OpportunityQuery = z.infer<typeof opportunityListQuerySchema>;

const includeRelations = {
  company: { select: { id: true, name: true, industry: true, location: true } },
  mainPerson: { select: { id: true, name: true, designation: true, email: true, phone: true } }
};

export async function listOpportunities(query: OpportunityQuery) {
  return prisma.opportunity.findMany({
    where: {
      companyId: query.companyId,
      stage: query.stage,
      status: query.status,
      OR: query.search
        ? [
            { productService: { contains: query.search, mode: "insensitive" } },
            { company: { name: { contains: query.search, mode: "insensitive" } } },
            { mainPerson: { name: { contains: query.search, mode: "insensitive" } } }
          ]
        : undefined
    },
    include: includeRelations,
    orderBy: { updatedAt: "desc" }
  });
}

export async function createOpportunity(data: OpportunityCreate) {
  const opportunity = await prisma.opportunity.create({ data, include: includeRelations });
  await logActivity({
    type: "opportunity_created",
    title: `Opportunity added: ${opportunity.productService}`,
    companyId: opportunity.companyId,
    personId: opportunity.mainPersonId ?? undefined,
    opportunityId: opportunity.id
  });
  return opportunity;
}

export async function getOpportunity(id: string) {
  const opportunity = await prisma.opportunity.findUnique({ where: { id }, include: includeRelations });
  if (!opportunity) throw new HttpError(404, "Opportunity not found");
  return opportunity;
}

export async function updateOpportunity(id: string, data: OpportunityUpdate) {
  const opportunity = await prisma.opportunity.update({ where: { id }, data, include: includeRelations });
  await logActivity({
    type: "opportunity_updated",
    title: `Opportunity updated: ${opportunity.productService}`,
    companyId: opportunity.companyId,
    personId: opportunity.mainPersonId ?? undefined,
    opportunityId: opportunity.id
  });
  return opportunity;
}

export async function updateOpportunityStage(id: string, data: OpportunityStageUpdate) {
  const opportunity = await prisma.opportunity.update({ where: { id }, data, include: includeRelations });
  await logActivity({
    type: "opportunity_stage_updated",
    title: `Opportunity moved to ${opportunity.stage}: ${opportunity.productService}`,
    companyId: opportunity.companyId,
    personId: opportunity.mainPersonId ?? undefined,
    opportunityId: opportunity.id
  });
  return opportunity;
}

export async function archiveOpportunity(id: string) {
  const opportunity = await prisma.opportunity.update({
    where: { id },
    data: { status: "archived" },
    include: includeRelations
  });
  await logActivity({
    type: "opportunity_archived",
    title: `Opportunity archived: ${opportunity.productService}`,
    companyId: opportunity.companyId,
    personId: opportunity.mainPersonId ?? undefined,
    opportunityId: opportunity.id
  });
  return opportunity;
}
