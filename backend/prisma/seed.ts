import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function withDaysFromToday(days: number) {
  const date = new Date();
  date.setHours(10, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date;
}

async function main() {
  const existingCompanyCount = await prisma.company.count();

  if (existingCompanyCount > 0) {
    console.log("Seed skipped because companies already exist.");
    return;
  }

  const apex = await prisma.company.create({
    data: {
      name: "Apex Manufacturing",
      website: "https://apex.example",
      industry: "Automotive Components",
      location: "Pune, Maharashtra",
      notes: "Potential fit for maintenance management rollout.",
      people: {
        create: [
          {
            name: "Ravi Kulkarni",
            designation: "Plant Head",
            department: "Operations",
            phone: "+91 98765 43210",
            whatsapp: "+91 98765 43210",
            email: "ravi.kulkarni@apex.example",
            decisionLevel: "decision_maker",
            contactStatus: "interested"
          },
          {
            name: "Meera Shah",
            designation: "Maintenance Manager",
            department: "Maintenance",
            email: "meera.shah@apex.example",
            decisionLevel: "influencer",
            contactStatus: "connected"
          }
        ]
      }
    },
    include: { people: true }
  });

  const summit = await prisma.company.create({
    data: {
      name: "Summit Process Industries",
      industry: "Industrial Processing",
      location: "Ahmedabad, Gujarat",
      notes: "New prospect from industrial software outreach.",
      people: {
        create: {
          name: "Arjun Menon",
          designation: "Engineering Head",
          department: "Engineering",
          phone: "+91 99887 76655",
          email: "arjun.menon@summit.example",
          decisionLevel: "influencer",
          contactStatus: "contacted"
        }
      }
    },
    include: { people: true }
  });

  const ravi = apex.people.find((person) => person.name === "Ravi Kulkarni");
  const meera = apex.people.find((person) => person.name === "Meera Shah");
  const arjun = summit.people[0];

  const call = await prisma.interaction.create({
    data: {
      companyId: apex.id,
      personId: ravi?.id,
      date: withDaysFromToday(-1),
      type: "phone_call",
      subject: "Maintenance workflow discussion",
      notes: "Discussed downtime tracking and follow-up demo interest.",
      outcome: "Interested in a short demo."
    }
  });

  await prisma.followUp.createMany({
    data: [
      {
        companyId: apex.id,
        personId: ravi?.id,
        interactionId: call.id,
        actionRequired: "Send demo agenda and confirm slot",
        dueDate: withDaysFromToday(0),
        priority: "high",
        status: "pending",
        notes: "Keep it short and focused on plant maintenance."
      },
      {
        companyId: apex.id,
        personId: meera?.id,
        actionRequired: "Ask about current maintenance software",
        dueDate: withDaysFromToday(2),
        priority: "medium",
        status: "pending"
      },
      {
        companyId: summit.id,
        personId: arjun.id,
        actionRequired: "Follow up on LinkedIn message",
        dueDate: withDaysFromToday(-2),
        priority: "urgent",
        status: "pending"
      }
    ]
  });

  await prisma.opportunity.create({
    data: {
      companyId: apex.id,
      mainPersonId: ravi?.id,
      productService: "Maintenance CRM and workflow pilot",
      dealValue: 250000,
      currency: "INR",
      stage: "interested",
      probability: 40,
      expectedCloseDate: withDaysFromToday(30),
      notes: "Start with one plant pilot."
    }
  });

  await prisma.activity.createMany({
    data: [
      { type: "company_created", title: "Company added: Apex Manufacturing", companyId: apex.id },
      { type: "company_created", title: "Company added: Summit Process Industries", companyId: summit.id },
      {
        type: "interaction_logged",
        title: "Call logged with Ravi Kulkarni",
        companyId: apex.id,
        personId: ravi?.id,
        interactionId: call.id
      },
      { type: "follow_up_created", title: "Follow-up created: Send demo agenda", companyId: apex.id, personId: ravi?.id },
      { type: "opportunity_created", title: "Opportunity added: Maintenance CRM pilot", companyId: apex.id, personId: ravi?.id }
    ]
  });

  console.log("Seed data created.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
