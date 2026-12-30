import { prisma } from "../../db.js";
import { HttpError } from "../../shared/errors.js";
import { logActivity } from "../activity/service.js";
import type {
  interactionCreateSchema,
  interactionListQuerySchema,
  interactionUpdateSchema
} from "./schemas.js";
import type { z } from "zod";

type InteractionCreate = z.infer<typeof interactionCreateSchema>;
type InteractionUpdate = z.infer<typeof interactionUpdateSchema>;
type InteractionQuery = z.infer<typeof interactionListQuerySchema>;

const includeRelations = {
  company: { select: { id: true, name: true } },
  person: { select: { id: true, name: true, designation: true } },
  followUps: true
};

export async function listInteractions(query: InteractionQuery) {
  return prisma.interaction.findMany({
    where: {
      companyId: query.companyId,
      personId: query.personId,
      type: query.type,
      date: {
        gte: query.from,
        lte: query.to
      }
    },
    include: includeRelations,
    orderBy: { date: "desc" }
  });
}

export async function createInteraction(data: InteractionCreate) {
  const { nextFollowUp, completeFollowUpId, ...interactionData } = data;
  return prisma.$transaction(async (tx) => {
  if (interactionData.personId) {
    const person = await tx.person.findFirst({ where: { id: interactionData.personId, companyId: interactionData.companyId, isArchived: false } });
    if (!person) throw new HttpError(400, "Contact must belong to the selected company.");
  }
  if (completeFollowUpId) {
    const completed = await tx.followUp.updateMany({
      where: { id: completeFollowUpId, companyId: interactionData.companyId, personId: interactionData.personId ?? null, status: "pending" },
      data: { status: "completed", completedAt: new Date() }
    });
    if (!completed.count) throw new HttpError(409, "This follow-up is no longer pending. Refresh before logging again.");
  }

  const interaction = await tx.interaction.create({
    data: {
      ...interactionData,
      followUps: nextFollowUp
        ? {
            create: {
              ...nextFollowUp,
              companyId: interactionData.companyId,
              personId: interactionData.personId
            }
          }
        : undefined
    },
    include: includeRelations
  });

  await tx.activity.create({ data: {
    type: "interaction_logged",
    title: `Interaction logged: ${interaction.type}`,
    description: [interaction.subject, interaction.notes, interaction.outcome && `Outcome: ${interaction.outcome}`, `Occurred: ${interaction.date.toISOString()}`].filter(Boolean).join("\n"),
    companyId: interaction.companyId,
    personId: interaction.personId ?? undefined,
    interactionId: interaction.id
  } });

  if (interaction.followUps.length > 0) {
    await tx.activity.create({ data: {
      type: "follow_up_created",
      title: `Follow-up created: ${interaction.followUps[0].actionRequired}`,
      companyId: interaction.companyId,
      personId: interaction.personId ?? undefined,
      interactionId: interaction.id,
      followUpId: interaction.followUps[0].id
    } });
  }

  if (completeFollowUpId) await tx.activity.create({ data: {
    type: "follow_up_completed", title: `Follow-up completed: ${interaction.subject ?? interaction.type}`,
    companyId: interaction.companyId, personId: interaction.personId, followUpId: completeFollowUpId, interactionId: interaction.id
  } });
  return interaction;
  });
}

export async function getInteraction(id: string) {
  const interaction = await prisma.interaction.findUnique({ where: { id }, include: includeRelations });
  if (!interaction) throw new HttpError(404, "Interaction not found");
  return interaction;
}

export async function updateInteraction(id: string, data: InteractionUpdate) {
  const interaction = await prisma.interaction.update({ where: { id }, data, include: includeRelations });
  await logActivity({
    type: "interaction_logged",
    title: `Interaction updated: ${interaction.type}`,
    description: interaction.subject ?? undefined,
    companyId: interaction.companyId,
    personId: interaction.personId ?? undefined,
    interactionId: interaction.id
  });
  return interaction;
}

export async function deleteInteraction(id: string) {
  const interaction = await prisma.interaction.delete({ where: { id } });
  return interaction;
}
