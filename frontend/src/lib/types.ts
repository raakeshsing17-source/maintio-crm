export type AuthUser = {
  role: "admin";
  username: string;
};

export type AuthSession = {
  token: string;
  user: AuthUser;
};
export type DecisionLevel = "decision_maker" | "influencer" | "user" | "procurement" | "unknown";
export type ContactStatus =
  | "new"
  | "contacted"
  | "connected"
  | "interested"
  | "demo_scheduled"
  | "proposal_sent"
  | "negotiation"
  | "not_interested";
export type InteractionType = "phone_call" | "whatsapp" | "email" | "linkedin" | "meeting" | "other";
export type FollowUpPriority = "low" | "medium" | "high" | "urgent";
export type FollowUpStatus = "pending" | "completed" | "cancelled";
export type OpportunityStage =
  | "lead"
  | "qualified"
  | "contacted"
  | "interested"
  | "demo"
  | "proposal"
  | "negotiation"
  | "won"
  | "lost";

export type Company = {
  id: string;
  parentCompanyId?: string;
  parentCompanyName?: string;
  name: string;
  website?: string;
  industry?: string;
  location?: string;
  notes?: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  childCompaniesCount?: number;
  facilitiesCount?: number;
  peopleCount?: number;
  activeOpportunities?: number;
  nextFollowUp?: string;
  lastActivity?: string;
};

export type CompanyFacility = {
  id: string;
  companyId: string;
  name: string;
  location?: string;
  implementationStatus: "not_started" | "planned" | "pilot" | "implemented" | "on_hold";
  notes?: string;
  createdAt: string;
  updatedAt: string;
};

export type Person = {
  id: string;
  companyId: string;
  companyName?: string;
  name: string;
  designation?: string;
  department?: string;
  phone?: string;
  phoneNumbers?: string[];
  whatsapp?: string;
  email?: string;
  linkedin?: string;
  decisionLevel: DecisionLevel;
  contactStatus: ContactStatus;
  notes?: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  lastInteraction?: string;
  nextAction?: string;
};

export type Interaction = {
  id: string;
  companyId: string;
  companyName?: string;
  personId: string;
  personName?: string;
  date: string;
  type: InteractionType;
  subject: string;
  notes?: string;
  outcome?: string;
  createdAt: string;
  updatedAt: string;
};

export type FollowUp = {
  id: string;
  companyId: string;
  companyName?: string;
  personId: string;
  personName?: string;
  designation?: string;
  interactionId?: string;
  actionRequired: string;
  dueDate: string;
  priority: FollowUpPriority;
  status: FollowUpStatus;
  notes?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type Opportunity = {
  id: string;
  companyId: string;
  companyName?: string;
  mainPersonId?: string;
  mainPersonName?: string;
  productService: string;
  dealValue: number;
  currency: string;
  stage: OpportunityStage;
  probability: number;
  expectedCloseDate?: string;
  notes?: string;
  status: "open" | "won" | "lost" | "archived";
  nextAction?: string;
  lastActivity?: string;
  createdAt: string;
  updatedAt: string;
};

export type ActivityRecord = {
  occurredAt?: string;
  id: string;
  type:
    | "company_created"
    | "company_updated"
    | "company_archived"
    | "company_restored"
    | "facility_created"
    | "facility_updated"
    | "prospect_queued"
    | "prospect_worked"
    | "data_exported"
    | "communication_message_sent"
    | "communication_message_received"
    | "person_created"
    | "person_updated"
    | "person_archived"
    | "person_restored"
    | "interaction_logged"
    | "follow_up_created"
    | "follow_up_updated"
    | "follow_up_completed"
    | "follow_up_cancelled"
    | "opportunity_created"
    | "opportunity_updated"
    | "opportunity_stage_updated"
    | "opportunity_archived";
  title: string;
  description: string;
  companyId?: string;
  companyName?: string;
  personId?: string;
  personName?: string;
  createdAt: string;
};

export type DashboardResponse = {
  todaysActions: FollowUp[];
  overdueActions: FollowUp[];
  upcomingActions: FollowUp[];
  recentActivity: ActivityRecord[];
  opportunitySummary: {
    totalCount: number;
    totalEstimatedValue: number;
    currency: string;
    byStage: Array<{
      stage: OpportunityStage;
      count: number;
      estimatedValue: number;
      status: "open" | "won" | "lost";
    }>;
  };
};

export type CommunicationSettings = {
  emailFromName: string;
  emailFromAddress: string;
  whatsappSenderNumber: string;
  telegramUsername: string;
  notifyTodaySummary: boolean;
  notifyOverdue: boolean;
};

export type ProspectStatus = "queued" | "selected_today" | "working" | "need_phone" | "wrong_contact" | "call_later" | "contacted" | "converted" | "skipped";

export type ProspectQueueItem = {
  id: string;
  companyName: string;
  contactName?: string;
  email?: string;
  phone?: string;
  phoneNumbers?: string[];
  designation?: string;
  industry?: string;
  location?: string;
  notes?: string;
  status: ProspectStatus;
  selectedForDate?: string;
  selectedAt?: string;
  selectedOrder?: number;
  callLaterAt?: string;
  duplicateType?: string;
  duplicateId?: string;
  duplicateReason?: string;
  workedAt?: string;
  companyId?: string;
  personId?: string;
  createdAt: string;
  updatedAt: string;
};

export type ProspectQueueSummary = Record<ProspectStatus, number>;

export type ImportPreviewRow = {
  row: number;
  company: string;
  name: string;
  action: "queue" | "review";
  status: string;
  duplicate?: {
    scope: "file" | "queue" | "crm_company" | "crm_person";
    id?: string | null;
    reason: string;
  };
};

export type ImportPreview = {
  batchId?: string;
  queued: number;
  uniqueCompanies: number;
  duplicatesInFile?: number;
  reviewCount?: number;
  skipped?: number;
  results: ImportPreviewRow[];
};

export type ProspectProductivity = {
  summary?: Partial<ProspectQueueSummary>;
  todayByStatus: Partial<ProspectQueueSummary>;
  last7Days: Array<{
    day: string;
    worked: number;
    contacted: number;
    converted: number;
    needPhone?: number;
    wrongContact?: number;
    callLater?: number;
  }>;
  duplicateSummary?: Record<string, number>;
  rates: {
    workedTotal: number;
    contactRate: number;
    conversionRate: number;
  };
  latestBatches?: ImportBatch[];
};

export type ImportBatch = {
  id: string;
  filename?: string;
  source?: string;
  rowCount: number;
  queuedCount: number;
  skippedCount: number;
  currentQueueCount?: number;
  createdAt: string;
};

export type DailyWorkbenchResponse = {
  todayFollowUps: FollowUp[];
  overdueFollowUps: FollowUp[];
  prospectBatch: ProspectQueueItem[];
  queueSummary: Partial<ProspectQueueSummary>;
  prospectProductivity?: ProspectProductivity;
};
export type SearchResponse = {
  companies: Company[];
  people: Person[];
};
export type CommunicationProvider = "whatsapp" | "telegram" | "email";
export type CommunicationDirection = "outbound" | "inbound";
export type CommunicationStatus = "draft" | "dry_run" | "queued" | "sent" | "delivered" | "received" | "failed";

export type CommunicationMessage = {
  id: string;
  provider: CommunicationProvider;
  direction: CommunicationDirection;
  status: CommunicationStatus;
  to?: string;
  from?: string;
  subject?: string;
  body: string;
  providerMessageId?: string;
  errorMessage?: string;
  companyId?: string;
  company?: { id: string; name: string };
  personId?: string;
  person?: { id: string; name: string; designation?: string };
  sentAt?: string;
  receivedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type CommunicationProviderStatus = {
  sendEnabled: boolean;
  providers: Record<CommunicationProvider, {
    authConfigured?: boolean;
    configured: boolean;
    webhookVerificationConfigured: boolean;
    requiredEnv: string[];
  }>;
};

export type SendCommunicationInput = {
  provider: CommunicationProvider;
  to: string;
  subject?: string;
  body: string;
  companyId?: string;
  personId?: string;
  dryRun?: boolean;
};


