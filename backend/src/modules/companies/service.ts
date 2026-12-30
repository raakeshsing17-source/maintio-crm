import { prisma } from "../../db.js";
import { HttpError } from "../../shared/errors.js";
import { logActivity } from "../activity/service.js";
import type {
  companyCreateSchema,
  companyFacilitySchema,
  companyFacilityUpdateSchema,
  companyListQuerySchema,
  companyUpdateSchema
} from "./schemas.js";
import type { z } from "zod";

type CompanyCreate = z.infer<typeof companyCreateSchema>;
type CompanyUpdate = z.infer<typeof companyUpdateSchema>;
type CompanyQuery = z.infer<typeof companyListQuerySchema>;
type CompanyFacilityCreate = z.infer<typeof companyFacilitySchema>;
type CompanyFacilityUpdate = z.infer<typeof companyFacilityUpdateSchema>;

const companyListInclude = {
  _count: { select: { childCompanies: true, facilities: true, people: true, opportunities: true } },
  parentCompany: { select: { id: true, name: true } },
  followUps: {
    where: { status: "pending" as const },
    orderBy: { dueDate: "asc" as const },
    take: 1
  },
  activities: {
    orderBy: { createdAt: "desc" as const },
    take: 1
  }
};

export async function listCompanies(query: CompanyQuery) {
  return prisma.company.findMany({
    where: {
      isArchived: query.includeArchived ? undefined : false,
      industry: query.industry ? { contains: query.industry, mode: "insensitive" } : undefined,
      location: query.location ? { contains: query.location, mode: "insensitive" } : undefined,
      OR: query.search
        ? [
            { name: { contains: query.search, mode: "insensitive" } },
            { industry: { contains: query.search, mode: "insensitive" } },
            { location: { contains: query.search, mode: "insensitive" } },
            { parentCompany: { name: { contains: query.search, mode: "insensitive" } } }
          ]
        : undefined
    },
    include: companyListInclude,
    orderBy: { updatedAt: "desc" }
  });
}

export async function createCompany(data: CompanyCreate) {
  const company = await prisma.company.create({ data });
  await logActivity({
    type: "company_created",
    title: `Company added: ${company.name}`,
    companyId: company.id
  });
  return company;
}

export async function getCompany(id: string) {
  const company = await prisma.company.findUnique({
    where: { id },
    include: {
      parentCompany: { select: { id: true, name: true, industry: true, location: true } },
      childCompanies: {
        where: { isArchived: false },
        include: { _count: { select: { facilities: true, people: true, opportunities: true } } },
        orderBy: { name: "asc" }
      },
      facilities: { orderBy: [{ implementationStatus: "asc" }, { name: "asc" }] },
      people: { where: { isArchived: false }, orderBy: { updatedAt: "desc" } },
      interactions: {
        include: { person: { select: { id: true, name: true, designation: true } } },
        orderBy: { date: "desc" }
      },
      followUps: {
        include: { person: { select: { id: true, name: true, designation: true } } },
        orderBy: { dueDate: "asc" }
      },
      opportunities: {
        include: { mainPerson: { select: { id: true, name: true, designation: true } } },
        orderBy: { updatedAt: "desc" }
      },
      activities: {
        include: {
          person: { select: { id: true, name: true, designation: true } }
        },
        orderBy: { createdAt: "desc" },
        take: 20
      }
    }
  });

  if (!company) {
    throw new HttpError(404, "Company not found");
  }

  return company;
}

export async function updateCompany(id: string, data: CompanyUpdate) {
  const company = await prisma.company.update({ where: { id }, data });
  await logActivity({
    type: "company_updated",
    title: `Company updated: ${company.name}`,
    companyId: company.id
  });
  return company;
}

export async function archiveCompany(id: string) {
  const company = await prisma.company.update({ where: { id }, data: { isArchived: true } });
  await logActivity({
    type: "company_archived",
    title: `Company archived: ${company.name}`,
    companyId: company.id
  });
  return company;
}

export async function restoreCompany(id: string) {
  const company = await prisma.company.update({ where: { id }, data: { isArchived: false } });
  await logActivity({
    type: "company_restored",
    title: `Company restored: ${company.name}`,
    companyId: company.id
  });
  return company;
}

export async function createCompanyFacility(companyId: string, data: CompanyFacilityCreate) {
  await ensureCompany(companyId);
  const facility = await prisma.companyFacility.create({ data: { ...data, companyId } });
  await logActivity({
    type: "facility_created",
    title: `Facility added: ${facility.name}`,
    companyId
  });
  return facility;
}

export async function updateCompanyFacility(companyId: string, facilityId: string, data: CompanyFacilityUpdate) {
  await ensureCompany(companyId);
  const existing = await prisma.companyFacility.findFirst({ where: { companyId, id: facilityId } });

  if (!existing) {
    throw new HttpError(404, "Facility not found for this company");
  }

  const facility = await prisma.companyFacility.update({ where: { id: facilityId }, data });
  await logActivity({
    type: "facility_updated",
    title: `Facility updated: ${facility.name}`,
    companyId
  });
  return facility;
}

async function ensureCompany(id: string) {
  const company = await prisma.company.findUnique({ where: { id }, select: { id: true } });
  if (!company) {
    throw new HttpError(404, "Company not found");
  }
}

