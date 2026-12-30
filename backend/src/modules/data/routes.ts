import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../db.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { requireAuth } from "../../shared/auth.js";
import { logActivity } from "../activity/service.js";

export const dataRouter = Router();

const optionalText = z.string().trim().max(10000).optional().default("");

const agentImportSchema = z.object({
  dryRun: z.boolean().optional().default(false),
  companies: z.array(z.object({
    name: z.string().trim().min(1).max(300),
    website: z.string().trim().max(500).optional().default(""),
    industry: z.string().trim().max(300).optional().default(""),
    location: z.string().trim().max(300).optional().default(""),
    notes: optionalText
  })).max(500).optional().default([]),
  people: z.array(z.object({
    companyName: z.string().trim().min(1).max(300),
    name: z.string().trim().min(1).max(300),
    designation: z.string().trim().max(300).optional().default(""),
    department: z.string().trim().max(300).optional().default(""),
    phone: z.string().trim().max(100).optional().default(""),
    whatsapp: z.string().trim().max(100).optional().default(""),
    email: z.union([z.string().email(), z.literal("")]).optional().default(""),
    linkedin: z.string().trim().max(500).optional().default(""),
    notes: optionalText
  })).max(500).optional().default([]),
  interactions: z.array(z.object({
    companyName: z.string().trim().min(1).max(300),
    personName: z.string().trim().max(300).optional().default(""),
    date: z.string().datetime().optional(),
    type: z.enum(["phone_call", "whatsapp", "email", "linkedin", "meeting", "other"]).optional().default("other"),
    subject: z.string().trim().max(300).optional().default(""),
    notes: optionalText,
    outcome: z.string().trim().max(1000).optional().default("")
  })).max(500).optional().default([]),
  followUps: z.array(z.object({
    companyName: z.string().trim().min(1).max(300),
    personName: z.string().trim().max(300).optional().default(""),
    actionRequired: z.string().trim().min(1).max(500),
    dueDate: z.string().datetime(),
    priority: z.enum(["low", "medium", "high", "urgent"]).optional().default("medium"),
    notes: optionalText
  })).max(500).optional().default([]),
  opportunities: z.array(z.object({
    companyName: z.string().trim().min(1).max(300),
    mainPersonName: z.string().trim().max(300).optional().default(""),
    productService: z.string().trim().min(1).max(300),
    dealValue: z.coerce.number().nonnegative().optional(),
    currency: z.string().trim().min(1).max(20).optional().default("INR"),
    stage: z.enum(["lead", "qualified", "contacted", "interested", "demo", "proposal", "negotiation", "won", "lost"]).optional().default("lead"),
    probability: z.coerce.number().int().min(0).max(100).optional(),
    expectedCloseDate: z.string().datetime().optional(),
    notes: optionalText
  })).max(500).optional().default([])
});

type WriteClient = Prisma.TransactionClient;

async function findOrCreateCompany(tx: WriteClient, input: { name: string; website?: string; industry?: string; location?: string; notes?: string }) {
  const existing = await tx.company.findFirst({ where: { name: { equals: input.name, mode: "insensitive" } } });
  if (existing) return existing;

  return tx.company.create({
    data: {
      name: input.name,
      website: input.website || undefined,
      industry: input.industry || undefined,
      location: input.location || undefined,
      notes: input.notes || undefined
    }
  });
}

async function findPerson(tx: WriteClient, companyId: string, name: string) {
  if (!name) return null;
  return tx.person.findFirst({ where: { companyId, name: { equals: name, mode: "insensitive" } } });
}

dataRouter.get(
  "/export",
  requireAuth,
  asyncHandler(async (req, res) => {
    const [companies, people, interactions, followUps, opportunities, activity, communicationMessages] = await Promise.all([
      prisma.company.findMany({ orderBy: { updatedAt: "desc" } }),
      prisma.person.findMany({ orderBy: { updatedAt: "desc" } }),
      prisma.interaction.findMany({ orderBy: { date: "desc" } }),
      prisma.followUp.findMany({ orderBy: { dueDate: "asc" } }),
      prisma.opportunity.findMany({ orderBy: { updatedAt: "desc" } }),
      prisma.activity.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.$queryRaw<any[]>`SELECT * FROM "CommunicationMessage" ORDER BY "createdAt" DESC`
    ]);

    await logActivity({
      type: "data_exported",
      title: "CRM data exported",
      description: `Export requested by ${req.auth?.username ?? "admin"}`
    });

    res.json({
      exportedAt: new Date().toISOString(),
      companies,
      people,
      interactions,
      followUps,
      opportunities,
      activity,
      communicationMessages
    });
  })
);

dataRouter.post(
  "/import",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = agentImportSchema.parse(req.body);
    const requested = {
      companies: body.companies.length,
      people: body.people.length,
      interactions: body.interactions.length,
      followUps: body.followUps.length,
      opportunities: body.opportunities.length
    };

    if (body.dryRun) {
      res.json({ dryRun: true, requested });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      let companiesCreated = 0;
      let peopleCreated = 0;
      let interactionsCreated = 0;
      let followUpsCreated = 0;
      let opportunitiesCreated = 0;

      for (const companyInput of body.companies) {
        const existing = await tx.company.findFirst({ where: { name: { equals: companyInput.name, mode: "insensitive" } } });
        await findOrCreateCompany(tx, companyInput);
        if (!existing) companiesCreated += 1;
      }

      for (const personInput of body.people) {
        const company = await findOrCreateCompany(tx, { name: personInput.companyName });
        const existing = await tx.person.findFirst({
          where: {
            companyId: company.id,
            OR: [
              { name: { equals: personInput.name, mode: "insensitive" } },
              ...(personInput.email ? [{ email: { equals: personInput.email, mode: "insensitive" as const } }] : []),
              ...(personInput.phone ? [{ phone: personInput.phone }] : [])
            ]
          }
        });
        if (existing) continue;

        await tx.person.create({
          data: {
            companyId: company.id,
            name: personInput.name,
            designation: personInput.designation || undefined,
            department: personInput.department || undefined,
            phone: personInput.phone || undefined,
            whatsapp: personInput.whatsapp || personInput.phone || undefined,
            email: personInput.email || undefined,
            linkedin: personInput.linkedin || undefined,
            notes: personInput.notes || undefined
          }
        });
        peopleCreated += 1;
      }

      for (const interactionInput of body.interactions) {
        const company = await findOrCreateCompany(tx, { name: interactionInput.companyName });
        const person = await findPerson(tx, company.id, interactionInput.personName);
        await tx.interaction.create({
          data: {
            companyId: company.id,
            personId: person?.id,
            date: interactionInput.date ? new Date(interactionInput.date) : new Date(),
            type: interactionInput.type,
            subject: interactionInput.subject || undefined,
            notes: interactionInput.notes || undefined,
            outcome: interactionInput.outcome || undefined
          }
        });
        interactionsCreated += 1;
      }

      for (const followUpInput of body.followUps) {
        const company = await findOrCreateCompany(tx, { name: followUpInput.companyName });
        const person = await findPerson(tx, company.id, followUpInput.personName);
        await tx.followUp.create({
          data: {
            companyId: company.id,
            personId: person?.id,
            actionRequired: followUpInput.actionRequired,
            dueDate: new Date(followUpInput.dueDate),
            priority: followUpInput.priority,
            notes: followUpInput.notes || undefined
          }
        });
        followUpsCreated += 1;
      }

      for (const opportunityInput of body.opportunities) {
        const company = await findOrCreateCompany(tx, { name: opportunityInput.companyName });
        const person = await findPerson(tx, company.id, opportunityInput.mainPersonName);
        await tx.opportunity.create({
          data: {
            companyId: company.id,
            mainPersonId: person?.id,
            productService: opportunityInput.productService,
            dealValue: opportunityInput.dealValue,
            currency: opportunityInput.currency,
            stage: opportunityInput.stage,
            probability: opportunityInput.probability,
            expectedCloseDate: opportunityInput.expectedCloseDate ? new Date(opportunityInput.expectedCloseDate) : undefined,
            notes: opportunityInput.notes || undefined
          }
        });
        opportunitiesCreated += 1;
      }

      return { companiesCreated, peopleCreated, interactionsCreated, followUpsCreated, opportunitiesCreated };
    }, { timeout: 60000 });

    await logActivity({
      type: "data_imported",
      title: "CRM data imported",
      description: `Agent import by ${req.auth?.username ?? "admin"}: ${JSON.stringify(result)}`
    });

    res.json({ dryRun: false, requested, result });
  })
);
