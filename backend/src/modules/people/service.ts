import { prisma } from "../../db.js";
import { HttpError } from "../../shared/errors.js";
import { logActivity } from "../activity/service.js";
import type { personCreateSchema, personListQuerySchema, personUpdateSchema } from "./schemas.js";
import type { z } from "zod";

type PersonCreate = z.infer<typeof personCreateSchema>;
type PersonUpdate = z.infer<typeof personUpdateSchema>;
type PersonQuery = z.infer<typeof personListQuerySchema>;

export async function listPeople(query: PersonQuery) {
  return prisma.person.findMany({
    where: {
      isArchived: query.includeArchived ? undefined : false,
      companyId: query.companyId,
      decisionLevel: query.decisionLevel,
      contactStatus: query.contactStatus,
      OR: query.search
        ? [
            { name: { contains: query.search, mode: "insensitive" } },
            { designation: { contains: query.search, mode: "insensitive" } },
            { email: { contains: query.search, mode: "insensitive" } },
            { phone: { contains: query.search, mode: "insensitive" } },
            { phoneNumbers: { has: query.search } },
            { company: { name: { contains: query.search, mode: "insensitive" } } }
          ]
        : undefined
    },
    include: {
      company: { select: { id: true, name: true, industry: true, location: true } },
      interactions: { orderBy: { date: "desc" }, take: 1 },
      followUps: {
        where: { status: "pending" },
        orderBy: { dueDate: "asc" },
        take: 1
      }
    },
    orderBy: { updatedAt: "desc" }
  });
}

export async function createPerson(data: PersonCreate) {
  const person = await prisma.person.create({ data, include: { company: { select: { id: true, name: true } } } });
  await logActivity({
    type: "person_created",
    title: `Contact added: ${person.name}`,
    companyId: person.companyId,
    personId: person.id
  });
  return person;
}

export async function getPerson(id: string) {
  const person = await prisma.person.findUnique({
    where: { id },
    include: {
      company: { select: { id: true, name: true, industry: true, location: true } },
      interactions: { orderBy: { date: "desc" } },
      followUps: { where: { status: "pending" }, orderBy: { dueDate: "asc" } },
      opportunities: {
        include: { company: { select: { id: true, name: true } } },
        orderBy: { updatedAt: "desc" }
      }
    }
  });

  if (!person) {
    throw new HttpError(404, "Person not found");
  }

  return person;
}

export async function updatePerson(id: string, data: PersonUpdate) {
  const person = await prisma.person.update({ where: { id }, data });
  await logActivity({
    type: "person_updated",
    title: `Contact updated: ${person.name}`,
    companyId: person.companyId,
    personId: person.id
  });
  return person;
}

export async function archivePerson(id: string) {
  const person = await prisma.person.update({ where: { id }, data: { isArchived: true } });
  await logActivity({
    type: "person_archived",
    title: `Contact archived: ${person.name}`,
    companyId: person.companyId,
    personId: person.id
  });
  return person;
}

export async function restorePerson(id: string) {
  const person = await prisma.person.update({ where: { id }, data: { isArchived: false } });
  await logActivity({
    type: "person_restored",
    title: `Contact restored: ${person.name}`,
    companyId: person.companyId,
    personId: person.id
  });
  return person;
}
