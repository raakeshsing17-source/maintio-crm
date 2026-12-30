import { prisma } from "../../db.js";

export async function searchCrm(term: string) {
  const q = term.trim();

  if (!q) {
    return { companies: [], people: [] };
  }

  const [companies, people] = await Promise.all([
    prisma.company.findMany({
      where: {
        isArchived: false,
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { industry: { contains: q, mode: "insensitive" } },
          { location: { contains: q, mode: "insensitive" } }
        ]
      },
      include: {
        _count: { select: { people: true, opportunities: true } },
        followUps: { where: { status: "pending" }, orderBy: { dueDate: "asc" }, take: 1 }
      },
      take: 10,
      orderBy: { updatedAt: "desc" }
    }),
    prisma.person.findMany({
      where: {
        isArchived: false,
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { designation: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
          { phoneNumbers: { has: q } },
          { company: { name: { contains: q, mode: "insensitive" } } },
          { company: { location: { contains: q, mode: "insensitive" } } }
        ]
      },
      include: {
        company: { select: { id: true, name: true, industry: true, location: true } },
        followUps: { where: { status: "pending" }, orderBy: { dueDate: "asc" }, take: 1 }
      },
      take: 10,
      orderBy: { updatedAt: "desc" }
    })
  ]);

  return { companies, people };
}
