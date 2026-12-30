import type { ActivityRecord, Company, DashboardResponse, FollowUp, Interaction, Opportunity, Person, SearchResponse } from "./types";

export const companies: Company[] = [
  {
    activeOpportunities: 2,
    createdAt: "2026-08-05T09:30:00.000Z",
    id: "company-1",
    industry: "Automotive Manufacturing",
    isArchived: false,
    lastActivity: "Call logged today",
    location: "Pune, Maharashtra",
    name: "Apex Auto Components",
    nextFollowUp: "2026-08-22",
    notes: "Multi-plant manufacturer evaluating maintenance digitization.",
    peopleCount: 3,
    updatedAt: "2026-08-22T08:20:00.000Z",
    website: "https://apexauto.example"
  },
  {
    activeOpportunities: 1,
    createdAt: "2026-08-07T11:10:00.000Z",
    id: "company-2",
    industry: "Chemicals",
    isArchived: false,
    lastActivity: "Follow-up created yesterday",
    location: "Vadodara, Gujarat",
    name: "Narmada Process Industries",
    nextFollowUp: "2026-08-21",
    notes: "Maintenance head asked for ROI examples before demo.",
    peopleCount: 2,
    updatedAt: "2026-08-21T12:00:00.000Z",
    website: "https://narmadaprocess.example"
  },
  {
    activeOpportunities: 0,
    createdAt: "2026-08-10T13:00:00.000Z",
    id: "company-3",
    industry: "Food Processing",
    isArchived: false,
    lastActivity: "LinkedIn interaction",
    location: "Bengaluru, Karnataka",
    name: "Greenline Foods",
    nextFollowUp: "2026-08-25",
    notes: "New prospect. Need identify purchase contact.",
    peopleCount: 1,
    updatedAt: "2026-08-20T15:20:00.000Z"
  }
];

export const people: Person[] = [
  {
    companyId: "company-1",
    companyName: "Apex Auto Components",
    contactStatus: "interested",
    createdAt: "2026-08-05T10:00:00.000Z",
    decisionLevel: "decision_maker",
    department: "Plant Operations",
    designation: "Plant Head",
    email: "ramesh.iyer@apexauto.example",
    id: "person-1",
    isArchived: false,
    lastInteraction: "Phone call today",
    linkedin: "https://linkedin.com/in/ramesh-iyer",
    name: "Ramesh Iyer",
    nextAction: "Send demo agenda",
    notes: "Owns plant-level maintenance software decisions.",
    phone: "+91 98765 43001",
    updatedAt: "2026-08-22T08:20:00.000Z",
    whatsapp: "+91 98765 43001"
  },
  {
    companyId: "company-1",
    companyName: "Apex Auto Components",
    contactStatus: "connected",
    createdAt: "2026-08-06T09:00:00.000Z",
    decisionLevel: "influencer",
    department: "Maintenance",
    designation: "Maintenance Manager",
    email: "neha.singh@apexauto.example",
    id: "person-2",
    isArchived: false,
    lastInteraction: "WhatsApp message yesterday",
    name: "Neha Singh",
    nextAction: "Confirm asset list",
    phone: "+91 98765 43002",
    updatedAt: "2026-08-21T14:10:00.000Z",
    whatsapp: "+91 98765 43002"
  },
  {
    companyId: "company-2",
    companyName: "Narmada Process Industries",
    contactStatus: "proposal_sent",
    createdAt: "2026-08-08T12:45:00.000Z",
    decisionLevel: "procurement",
    department: "Purchase",
    designation: "Purchase Manager",
    email: "kavita.patel@narmadaprocess.example",
    id: "person-3",
    isArchived: false,
    lastInteraction: "Email sent 20 Aug",
    name: "Kavita Patel",
    nextAction: "Follow up on commercials",
    phone: "+91 98765 43003",
    updatedAt: "2026-08-20T10:00:00.000Z"
  },
  {
    companyId: "company-3",
    companyName: "Greenline Foods",
    contactStatus: "contacted",
    createdAt: "2026-08-10T13:20:00.000Z",
    decisionLevel: "unknown",
    department: "Engineering",
    designation: "Engineering Head",
    email: "arun.menon@greenline.example",
    id: "person-4",
    isArchived: false,
    lastInteraction: "LinkedIn message 20 Aug",
    linkedin: "https://linkedin.com/in/arun-menon",
    name: "Arun Menon",
    nextAction: "Ask for maintenance owner",
    updatedAt: "2026-08-20T15:20:00.000Z"
  }
];

export const interactions: Interaction[] = [
  {
    companyId: "company-1",
    companyName: "Apex Auto Components",
    createdAt: "2026-08-22T08:20:00.000Z",
    date: "2026-08-22",
    id: "interaction-1",
    notes: "Discussed maintenance downtime tracking and demo expectations.",
    outcome: "Interested in a focused demo next week.",
    personId: "person-1",
    personName: "Ramesh Iyer",
    subject: "Discovery call",
    type: "phone_call",
    updatedAt: "2026-08-22T08:20:00.000Z"
  },
  {
    companyId: "company-1",
    companyName: "Apex Auto Components",
    createdAt: "2026-08-21T14:10:00.000Z",
    date: "2026-08-21",
    id: "interaction-2",
    notes: "Asked Neha for asset count and maintenance process details.",
    outcome: "She will share asset list.",
    personId: "person-2",
    personName: "Neha Singh",
    subject: "Asset list request",
    type: "whatsapp",
    updatedAt: "2026-08-21T14:10:00.000Z"
  },
  {
    companyId: "company-2",
    companyName: "Narmada Process Industries",
    createdAt: "2026-08-20T10:00:00.000Z",
    date: "2026-08-20",
    id: "interaction-3",
    notes: "Sent commercial proposal and implementation outline.",
    outcome: "Procurement review pending.",
    personId: "person-3",
    personName: "Kavita Patel",
    subject: "Proposal email",
    type: "email",
    updatedAt: "2026-08-20T10:00:00.000Z"
  }
];

export const followUps: FollowUp[] = [
  {
    actionRequired: "Send demo agenda and confirm available slot",
    companyId: "company-1",
    companyName: "Apex Auto Components",
    createdAt: "2026-08-22T08:25:00.000Z",
    designation: "Plant Head",
    dueDate: "2026-08-22",
    id: "follow-1",
    interactionId: "interaction-1",
    notes: "Keep demo focused on downtime and preventive maintenance.",
    personId: "person-1",
    personName: "Ramesh Iyer",
    priority: "urgent",
    status: "pending",
    updatedAt: "2026-08-22T08:25:00.000Z"
  },
  {
    actionRequired: "Follow up on proposal commercials",
    companyId: "company-2",
    companyName: "Narmada Process Industries",
    createdAt: "2026-08-20T10:05:00.000Z",
    designation: "Purchase Manager",
    dueDate: "2026-08-21",
    id: "follow-2",
    interactionId: "interaction-3",
    notes: "Ask if any approval blocker exists.",
    personId: "person-3",
    personName: "Kavita Patel",
    priority: "high",
    status: "pending",
    updatedAt: "2026-08-20T10:05:00.000Z"
  },
  {
    actionRequired: "Confirm asset list for demo preparation",
    companyId: "company-1",
    companyName: "Apex Auto Components",
    createdAt: "2026-08-21T14:15:00.000Z",
    designation: "Maintenance Manager",
    dueDate: "2026-08-23",
    id: "follow-3",
    interactionId: "interaction-2",
    personId: "person-2",
    personName: "Neha Singh",
    priority: "medium",
    status: "pending",
    updatedAt: "2026-08-21T14:15:00.000Z"
  },
  {
    actionRequired: "Ask who owns maintenance software decision",
    companyId: "company-3",
    companyName: "Greenline Foods",
    createdAt: "2026-08-20T15:25:00.000Z",
    designation: "Engineering Head",
    dueDate: "2026-08-25",
    id: "follow-4",
    notes: "Simple LinkedIn message is enough.",
    personId: "person-4",
    personName: "Arun Menon",
    priority: "low",
    status: "pending",
    updatedAt: "2026-08-20T15:25:00.000Z"
  },
  {
    actionRequired: "Send product one-pager",
    companyId: "company-1",
    companyName: "Apex Auto Components",
    completedAt: "2026-08-20T16:00:00.000Z",
    createdAt: "2026-08-18T10:00:00.000Z",
    designation: "Plant Head",
    dueDate: "2026-08-20",
    id: "follow-5",
    personId: "person-1",
    personName: "Ramesh Iyer",
    priority: "medium",
    status: "completed",
    updatedAt: "2026-08-20T16:00:00.000Z"
  }
];

export const opportunities: Opportunity[] = [
  {
    companyId: "company-1",
    companyName: "Apex Auto Components",
    createdAt: "2026-08-07T09:00:00.000Z",
    currency: "INR",
    dealValue: 850000,
    expectedCloseDate: "2026-09-25",
    id: "opp-1",
    lastActivity: "Discovery call today",
    mainPersonId: "person-1",
    mainPersonName: "Ramesh Iyer",
    nextAction: "Schedule demo",
    notes: "Plant maintenance digitization pilot.",
    probability: 55,
    productService: "Maintenance CRM and work order setup",
    stage: "demo",
    status: "open",
    updatedAt: "2026-08-22T08:20:00.000Z"
  },
  {
    companyId: "company-2",
    companyName: "Narmada Process Industries",
    createdAt: "2026-08-09T11:00:00.000Z",
    currency: "INR",
    dealValue: 620000,
    expectedCloseDate: "2026-09-10",
    id: "opp-2",
    lastActivity: "Proposal email 20 Aug",
    mainPersonId: "person-3",
    mainPersonName: "Kavita Patel",
    nextAction: "Commercial follow-up",
    probability: 65,
    productService: "Annual software subscription",
    stage: "proposal",
    status: "open",
    updatedAt: "2026-08-20T10:00:00.000Z"
  },
  {
    companyId: "company-1",
    companyName: "Apex Auto Components",
    createdAt: "2026-08-12T11:30:00.000Z",
    currency: "INR",
    dealValue: 350000,
    expectedCloseDate: "2026-10-05",
    id: "opp-3",
    lastActivity: "New requirement added",
    mainPersonId: "person-2",
    mainPersonName: "Neha Singh",
    nextAction: "Collect asset count",
    probability: 35,
    productService: "Asset master cleanup",
    stage: "qualified",
    status: "open",
    updatedAt: "2026-08-21T14:10:00.000Z"
  }
];

export const activity: ActivityRecord[] = [
  {
    companyId: "company-1",
    companyName: "Apex Auto Components",
    createdAt: "2026-08-22T08:25:00.000Z",
    description: "Follow-up created for Ramesh Iyer",
    id: "activity-1",
    personId: "person-1",
    personName: "Ramesh Iyer",
    title: "Demo agenda follow-up",
    type: "follow_up_created"
  },
  {
    companyId: "company-1",
    companyName: "Apex Auto Components",
    createdAt: "2026-08-22T08:20:00.000Z",
    description: "Phone call completed with plant head",
    id: "activity-2",
    personId: "person-1",
    personName: "Ramesh Iyer",
    title: "Discovery call logged",
    type: "interaction_logged"
  },
  {
    companyId: "company-2",
    companyName: "Narmada Process Industries",
    createdAt: "2026-08-20T10:00:00.000Z",
    description: "Proposal stage updated after commercial email",
    id: "activity-3",
    personId: "person-3",
    personName: "Kavita Patel",
    title: "Opportunity updated",
    type: "opportunity_updated"
  },
  {
    companyId: "company-3",
    companyName: "Greenline Foods",
    createdAt: "2026-08-10T13:00:00.000Z",
    description: "Food processing prospect added",
    id: "activity-4",
    title: "New company added",
    type: "company_created"
  }
];

export const dashboard: DashboardResponse = {
  opportunitySummary: {
    byStage: [
      { count: 1, estimatedValue: 350000, stage: "qualified", status: "open" },
      { count: 1, estimatedValue: 850000, stage: "demo", status: "open" },
      { count: 1, estimatedValue: 620000, stage: "proposal", status: "open" }
    ],
    currency: "INR",
    totalCount: opportunities.length,
    totalEstimatedValue: opportunities.reduce((sum, opportunity) => sum + opportunity.dealValue, 0)
  },
  overdueActions: followUps.filter((followUp) => followUp.status === "pending" && followUp.dueDate < "2026-08-22"),
  recentActivity: activity,
  todaysActions: followUps.filter((followUp) => followUp.status === "pending" && followUp.dueDate === "2026-08-22"),
  upcomingActions: followUps.filter((followUp) => followUp.status === "pending" && followUp.dueDate > "2026-08-22")
};

export function getCompanyDetail(companyId: string) {
  return {
    activity: activity.filter((item) => item.companyId === companyId),
    company: companies.find((company) => company.id === companyId),
    followUps: followUps.filter((followUp) => followUp.companyId === companyId),
    interactions: interactions.filter((interaction) => interaction.companyId === companyId),
    opportunities: opportunities.filter((opportunity) => opportunity.companyId === companyId),
    people: people.filter((person) => person.companyId === companyId)
  };
}

export function getPersonDetail(personId: string) {
  return {
    followUps: followUps.filter((followUp) => followUp.personId === personId && followUp.status === "pending"),
    interactions: interactions.filter((interaction) => interaction.personId === personId),
    opportunities: opportunities.filter((opportunity) => opportunity.mainPersonId === personId),
    person: people.find((item) => item.id === personId)
  };
}

export function mockSearch(query: string): SearchResponse {
  const term = query.trim().toLowerCase();
  if (!term) return { companies: [], people: [] };

  return {
    companies: companies.filter((company) =>
      [company.name, company.industry, company.location].some((value) => value?.toLowerCase().includes(term))
    ),
    people: people.filter((person) =>
      [person.name, person.companyName, person.designation, person.email, person.phone, person.department].some((value) =>
        value?.toLowerCase().includes(term)
      )
    )
  };
}
