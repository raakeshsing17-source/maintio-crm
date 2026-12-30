import { OpportunityStage } from "@prisma/client";
import { prisma } from "../../db.js";

const actionInclude = {
  company: { select: { id: true, name: true, industry: true, location: true } },
  person: { select: { id: true, name: true, designation: true } }
};

function dayRange(date = new Date()) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

export async function getDashboard() {
  const { start, end } = dayRange();
  const upcomingEnd = new Date(end);
  upcomingEnd.setDate(upcomingEnd.getDate() + 7);

  const [todaysActions, overdueActions, upcomingActions, recentActivity, opportunities] = await Promise.all([
    prisma.followUp.findMany({
      where: { status: "pending", dueDate: { gte: start, lte: end } },
      include: actionInclude,
      orderBy: [{ priority: "desc" }, { dueDate: "asc" }]
    }),
    prisma.followUp.findMany({
      where: { status: "pending", dueDate: { lt: start } },
      include: actionInclude,
      orderBy: [{ dueDate: "asc" }, { priority: "desc" }]
    }),
    prisma.followUp.findMany({
      where: { status: "pending", dueDate: { gt: end, lte: upcomingEnd } },
      include: actionInclude,
      orderBy: { dueDate: "asc" }
    }),
    prisma.activity.findMany({
      include: {
        interaction: { select: { date: true, notes: true, outcome: true, subject: true } },
        company: { select: { id: true, name: true } },
        person: { select: { id: true, name: true, designation: true } }
      },
      orderBy: { createdAt: "desc" },
      take: 12
    }),
    prisma.opportunity.findMany({
      where: { status: { not: "archived" } },
      select: { id: true, stage: true, status: true, dealValue: true, currency: true }
    })
  ]);

  const byStage = Object.values(OpportunityStage)
    .map((stage) => {
      const stageOpportunities = opportunities.filter((opportunity) => opportunity.stage === stage);
      return {
        stage,
        status: stage === "won" ? "won" : stage === "lost" ? "lost" : "open",
        count: stageOpportunities.length,
        estimatedValue: stageOpportunities.reduce((total, opportunity) => total + Number(opportunity.dealValue ?? 0), 0)
      };
    })
    .filter((stageSummary) => stageSummary.count > 0 || stageSummary.estimatedValue > 0);

  return {
    todaysActions,
    overdueActions,
    upcomingActions,
    recentActivity,
    opportunitySummary: {
      totalCount: opportunities.length,
      totalEstimatedValue: opportunities.reduce((total, opportunity) => total + Number(opportunity.dealValue ?? 0), 0),
      currency: opportunities[0]?.currency ?? "INR",
      byStage
    }
  };
}
