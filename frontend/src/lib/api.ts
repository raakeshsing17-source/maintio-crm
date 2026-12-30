import type {
  ActivityRecord,
  AuthSession,
  CommunicationMessage,
  CommunicationProviderStatus,
  CommunicationSettings,
  Company,
  CompanyFacility,
  DailyWorkbenchResponse,
  DashboardResponse,
  FollowUp,
  ImportBatch,
  ImportPreview,
  Interaction,
  Opportunity,
  Person,
  ProspectQueueItem,
  ProspectQueueSummary,
  ProspectProductivity,
  ProspectStatus,
  SearchResponse
} from "./types";

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "";
const COMMUNICATION_SETTINGS_KEY = "maintio.communicationSettings";
const AUTH_SESSION_KEY = "maintio.authSession";

const defaultCommunicationSettings: CommunicationSettings = {
  emailFromAddress: "",
  emailFromName: "",
  notifyOverdue: true,
  notifyTodaySummary: true,
  telegramUsername: "",
  whatsappSenderNumber: ""
};

type CompanyDetail = {
  activity: ActivityRecord[];
  childCompanies: Company[];
  company?: Company;
  facilities: CompanyFacility[];
  followUps: FollowUp[];
  interactions: Interaction[];
  opportunities: Opportunity[];
  people: Person[];
};

type PersonDetail = {
  followUps: FollowUp[];
  interactions: Interaction[];
  opportunities: Opportunity[];
  person?: Person;
};

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  const session = getAuthSession();

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(session ? { Authorization: `Bearer ${session.token}` } : {}),
        ...options.headers
      }
    });
  } catch {
    throw new Error("Backend API is not reachable. Start it with `pnpm dev:backend`, then refresh this page.");
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    if (response.status === 401) {
      clearAuthSession();
      window.dispatchEvent(new Event("maintio:auth-expired"));
    }
    throw new Error(body.message ?? body.error ?? `Request failed with ${response.status}`);
  }

  return response.json() as Promise<T>;
}

function getAuthSession(): AuthSession | null {
  const launchSession = new URLSearchParams(window.location.hash.slice(1)).get("maintio-session");
  if (launchSession) {
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    try {
      const session = JSON.parse(launchSession) as AuthSession;
      if (typeof session.token === "string" && session.user?.role === "admin" && typeof session.user.username === "string") {
        saveAuthSession(session);
        return session;
      }
    } catch {
      // An invalid launch link falls back to the regular sign-in screen.
    }
  }

  const stored = window.localStorage.getItem(AUTH_SESSION_KEY);
  if (!stored) return null;

  try {
    return JSON.parse(stored) as AuthSession;
  } catch {
    window.localStorage.removeItem(AUTH_SESSION_KEY);
    return null;
  }
}

function saveAuthSession(session: AuthSession) {
  window.localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
}

function clearAuthSession() {
  window.localStorage.removeItem(AUTH_SESSION_KEY);
}
function toDateOnly(value?: string | null) {
  if (!value) return undefined;
  return value.slice(0, 10);
}

function normalizeCompany(company: any): Company {
  return {
    ...company,
    activeOpportunities: company.activeOpportunities ?? company._count?.opportunities ?? company.opportunities?.length ?? 0,
    childCompaniesCount: company.childCompaniesCount ?? company._count?.childCompanies ?? company.childCompanies?.length ?? 0,
    facilitiesCount: company.facilitiesCount ?? company._count?.facilities ?? company.facilities?.length ?? 0,
    lastActivity: company.lastActivity ?? company.activities?.[0]?.title,
    nextFollowUp: company.nextFollowUp ?? toDateOnly(company.followUps?.[0]?.dueDate),
    parentCompanyName: company.parentCompanyName ?? company.parentCompany?.name,
    peopleCount: company.peopleCount ?? company._count?.people ?? company.people?.length ?? 0
  };
}

function normalizeFacility(facility: any): CompanyFacility {
  return { ...facility };
}

function normalizePerson(person: any): Person {
  return {
    ...person,
    phoneNumbers: person.phoneNumbers?.length ? person.phoneNumbers : person.phone ? [person.phone] : [],
    companyName: person.companyName ?? person.company?.name,
    lastInteraction: person.lastInteraction ?? person.interactions?.[0]?.subject,
    nextAction: person.nextAction ?? person.followUps?.[0]?.actionRequired
  };
}

function normalizeInteraction(interaction: any): Interaction {
  return {
    ...interaction,
    companyName: interaction.companyName ?? interaction.company?.name,
    date: interaction.date,
    personName: interaction.personName ?? interaction.person?.name
  };
}

function normalizeFollowUp(followUp: any): FollowUp {
  return {
    ...followUp,
    companyName: followUp.companyName ?? followUp.company?.name,
    designation: followUp.designation ?? followUp.person?.designation,
    dueDate: followUp.dueDate,
    personName: followUp.personName ?? followUp.person?.name
  };
}

function normalizeOpportunity(opportunity: any): Opportunity {
  const dealValue = Number(opportunity.dealValue ?? 0);

  return {
    ...opportunity,
    companyName: opportunity.companyName ?? opportunity.company?.name,
    dealValue,
    expectedCloseDate: toDateOnly(opportunity.expectedCloseDate) ?? opportunity.expectedCloseDate,
    mainPersonName: opportunity.mainPersonName ?? opportunity.mainPerson?.name
  };
}

function normalizeActivity(activity: any): ActivityRecord {
  const companyName = activity.companyName ?? activity.company?.name;
  const personName = activity.personName ?? activity.person?.name;
  const context = [companyName, personName].filter(Boolean).join(" - ");

  return {
    ...activity,
    companyName,
    description: activity.type === "interaction_logged" && activity.interaction
      ? [activity.interaction.subject, activity.interaction.notes, activity.interaction.outcome && `Outcome: ${activity.interaction.outcome}`].filter(Boolean).join("\n")
      : activity.description ?? context,
    occurredAt: activity.interaction?.date,
    personName
  };
}

export const api = {
  getAuthSession,

  clearAuthSession,

  async login(username: string, password: string): Promise<AuthSession> {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      body: JSON.stringify({ username, password }),
      headers: { "Content-Type": "application/json" },
      method: "POST"
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.message ?? body.error ?? `Login failed with ${response.status}`);
    }

    const session = (await response.json()) as AuthSession;
    saveAuthSession(session);
    return session;
  },
  async importContacts(rows: Record<string, string>[], preview: boolean, meta: { filename?: string; fileType?: "xlsx" | "csv" | "manual"; source?: string; approvedDuplicateRows?: number[] } = {}): Promise<ImportPreview> {
    return request("/api/imports", { method: "POST", body: JSON.stringify({ rows, preview, ...meta }) });
  },


  async getDailyWorkbench(): Promise<DailyWorkbenchResponse> {
    const data = await request<any>("/api/workbench/daily");
    return {
      overdueFollowUps: (data.overdueFollowUps ?? []).map(normalizeFollowUp),
      prospectBatch: data.prospectBatch ?? [],
      queueSummary: data.queueSummary ?? {},
      prospectProductivity: data.prospectProductivity,
      todayFollowUps: (data.todayFollowUps ?? []).map(normalizeFollowUp)
    };
  },

  async getProspectAnalytics(): Promise<ProspectProductivity> {
    return request("/api/imports/analytics");
  },

  async listImportBatches(): Promise<ImportBatch[]> {
    const data = await request<{ batches: ImportBatch[] }>("/api/imports/batches");
    return data.batches;
  },

  async selectProspectsForToday(limit = 20): Promise<{ selected: number }> {
    return request("/api/imports/queue/select-today", { body: JSON.stringify({ limit }), method: "POST" });
  },
  async listProspectQueue(filters: { search?: string; status?: ProspectStatus } = {}): Promise<{ items: ProspectQueueItem[]; summary: ProspectQueueSummary }> {
    const params = new URLSearchParams();
    if (filters.search) params.set("search", filters.search);
    if (filters.status) params.set("status", filters.status);
    const query = params.toString() ? `?${params}` : "";
    const data = await request<{ items: ProspectQueueItem[]; summary: ProspectQueueSummary }>(`/api/imports/queue${query}`);
    return data;
  },

  async workProspect(id: string, data: {
    companyName: string;
    contactName?: string;
    email?: string;
    phone?: string;
    phoneNumbers?: string[];
    designation?: string;
    industry?: string;
    location?: string;
    notes?: string;
    interactionType?: Interaction["type"];
    interactionSubject?: string;
    interactionNotes?: string;
    outcome?: string;
    nextAction?: string;
    nextActionDate?: string;
    priority?: FollowUp["priority"];
    status?: Exclude<ProspectStatus, "queued">;
    promoteToCrm?: boolean;
  }): Promise<{ company?: Company; personId?: string; promoted?: boolean; status: ProspectStatus }> {
    return request(`/api/imports/queue/${id}/work`, { body: JSON.stringify(data), method: "PATCH" });
  },
  async getDashboard(): Promise<DashboardResponse> {
    const data = await request<any>("/api/dashboard");
    const byStage = Array.isArray(data.opportunitySummary.byStage)
      ? data.opportunitySummary.byStage
      : Object.entries(data.opportunitySummary.byStage ?? {}).map(([stage, item]: [string, any]) => ({
          stage,
          status: stage === "won" ? "won" : stage === "lost" ? "lost" : "open",
          ...item
        }));

    return {
      opportunitySummary: {
        ...data.opportunitySummary,
        byStage: byStage.filter((item: any) => item.count > 0 || item.estimatedValue > 0)
      },
      overdueActions: data.overdueActions.map(normalizeFollowUp),
      recentActivity: data.recentActivity.map(normalizeActivity),
      todaysActions: data.todaysActions.map(normalizeFollowUp),
      upcomingActions: data.upcomingActions.map(normalizeFollowUp)
    };
  },

  async listCompanies(search?: string, includeArchived = false): Promise<Company[]> {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (includeArchived) params.set("includeArchived", "true");
    const query = params.toString() ? `?${params}` : "";
    const data = await request<{ companies: any[] }>(`/api/companies${query}`);
    return data.companies.map(normalizeCompany);
  },

  async createCompany(data: Pick<Company, "name" | "website" | "industry" | "location" | "notes"> & { parentCompanyId?: string }): Promise<Company> {
    const result = await request<{ company: any }>("/api/companies", { body: JSON.stringify(data), method: "POST" });
    return normalizeCompany(result.company);
  },

  async createSubCompany(parentCompanyId: string, data: Pick<Company, "name" | "website" | "industry" | "location" | "notes">): Promise<Company> {
    const result = await request<{ company: any }>(`/api/companies/${parentCompanyId}/sub-companies`, {
      body: JSON.stringify(data),
      method: "POST"
    });
    return normalizeCompany(result.company);
  },

  async updateCompany(id: string, data: Partial<Pick<Company, "name" | "website" | "industry" | "location" | "notes">>): Promise<Company> {
    const result = await request<{ company: any }>(`/api/companies/${id}`, { body: JSON.stringify(data), method: "PATCH" });
    return normalizeCompany(result.company);
  },

  async archiveCompany(id: string): Promise<Company> {
    const result = await request<{ company: any }>(`/api/companies/${id}/archive`, { method: "PATCH" });
    return normalizeCompany(result.company);
  },

  async restoreCompany(id: string): Promise<Company> {
    const result = await request<{ company: any }>(`/api/companies/${id}/restore`, { method: "PATCH" });
    return normalizeCompany(result.company);
  },

  async createCompanyFacility(companyId: string, data: Pick<CompanyFacility, "name" | "location" | "implementationStatus" | "notes">): Promise<CompanyFacility> {
    const result = await request<{ facility: any }>(`/api/companies/${companyId}/facilities`, {
      body: JSON.stringify(data),
      method: "POST"
    });
    return normalizeFacility(result.facility);
  },

  async updateCompanyFacility(companyId: string, facilityId: string, data: Partial<Pick<CompanyFacility, "name" | "location" | "implementationStatus" | "notes">>): Promise<CompanyFacility> {
    const result = await request<{ facility: any }>(`/api/companies/${companyId}/facilities/${facilityId}`, {
      body: JSON.stringify(data),
      method: "PATCH"
    });
    return normalizeFacility(result.facility);
  },

  async getCompanyDetail(id: string): Promise<CompanyDetail> {
    const data = await request<{ company: any }>(`/api/companies/${id}`);
    const company = normalizeCompany(data.company);
    return {
      activity: (data.company.activities ?? []).map(normalizeActivity),
      childCompanies: (data.company.childCompanies ?? []).map(normalizeCompany),
      company,
      facilities: (data.company.facilities ?? []).map(normalizeFacility),
      followUps: (data.company.followUps ?? []).map(normalizeFollowUp),
      interactions: (data.company.interactions ?? []).map(normalizeInteraction),
      opportunities: (data.company.opportunities ?? []).map(normalizeOpportunity),
      people: (data.company.people ?? []).map((person: any) => normalizePerson({ ...person, company }))
    };
  },

  async listPeople(search?: string, includeArchived = false): Promise<Person[]> {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (includeArchived) params.set("includeArchived", "true");
    const query = params.toString() ? `?${params}` : "";
    const data = await request<{ people: any[] }>(`/api/people${query}`);
    return data.people.map(normalizePerson);
  },

  async createPerson(data: Partial<Person> & Pick<Person, "companyId" | "name">): Promise<Person> {
    const result = await request<{ person: any }>("/api/people", { body: JSON.stringify(data), method: "POST" });
    return normalizePerson(result.person);
  },

  async updatePerson(id: string, data: Partial<Omit<Person, "id" | "companyId" | "createdAt" | "updatedAt">>): Promise<Person> {
    const result = await request<{ person: any }>(`/api/people/${id}`, { body: JSON.stringify(data), method: "PATCH" });
    return normalizePerson(result.person);
  },

  async archivePerson(id: string): Promise<Person> {
    const result = await request<{ person: any }>(`/api/people/${id}/archive`, { method: "PATCH" });
    return normalizePerson(result.person);
  },

  async restorePerson(id: string): Promise<Person> {
    const result = await request<{ person: any }>(`/api/people/${id}/restore`, { method: "PATCH" });
    return normalizePerson(result.person);
  },

  async getPersonDetail(id: string): Promise<PersonDetail> {
    const data = await request<{ person: any }>(`/api/people/${id}`);
    const person = normalizePerson(data.person);
    return {
      followUps: (data.person.followUps ?? []).map(normalizeFollowUp),
      interactions: (data.person.interactions ?? []).map((interaction: any) =>
        normalizeInteraction({ ...interaction, company: data.person.company, person })
      ),
      opportunities: (data.person.opportunities ?? []).map(normalizeOpportunity),
      person
    };
  },

  async listFollowUps(view: "today" | "overdue" | "upcoming" | "completed" | "all" = "all"): Promise<FollowUp[]> {
    const data = await request<{ followUps: any[] }>(`/api/follow-ups?view=${view}`);
    return data.followUps.map(normalizeFollowUp);
  },

  async createFollowUp(data: {
    actionRequired: string;
    companyId: string;
    dueDate: string;
    notes?: string;
    personId?: string;
    priority?: FollowUp["priority"];
  }): Promise<FollowUp> {
    const result = await request<{ followUp: any }>("/api/follow-ups", { body: JSON.stringify(data), method: "POST" });
    return normalizeFollowUp(result.followUp);
  },

  async completeFollowUp(id: string): Promise<FollowUp> {
    const result = await request<{ followUp: any }>(`/api/follow-ups/${id}/complete`, { method: "PATCH" });
    return normalizeFollowUp(result.followUp);
  },

  async updateFollowUp(id: string, data: { actionRequired: string; dueDate: string; notes?: string; priority?: FollowUp["priority"] }): Promise<FollowUp> {
    const result = await request<{ followUp: any }>(`/api/follow-ups/${id}`, { body: JSON.stringify(data), method: "PATCH" });
    return normalizeFollowUp(result.followUp);
  },

  async rescheduleFollowUp(id: string, dueDate: string): Promise<FollowUp> {
    const result = await request<{ followUp: any }>(`/api/follow-ups/${id}/reschedule`, {
      body: JSON.stringify({ dueDate }),
      method: "PATCH"
    });
    return normalizeFollowUp(result.followUp);
  },

  async cancelFollowUp(id: string): Promise<FollowUp> {
    const result = await request<{ followUp: any }>(`/api/follow-ups/${id}/cancel`, { method: "PATCH" });
    return normalizeFollowUp(result.followUp);
  },

  async createInteraction(data: {
    completeFollowUpId?: string;
    companyId: string;
    date: string;
    nextFollowUp?: {
      actionRequired: string;
      dueDate: string;
      notes?: string;
      priority?: FollowUp["priority"];
    };
    notes?: string;
    outcome?: string;
    personId?: string;
    subject?: string;
    type: Interaction["type"];
  }): Promise<Interaction> {
    const result = await request<{ interaction: any }>("/api/interactions", { body: JSON.stringify(data), method: "POST" });
    return normalizeInteraction(result.interaction);
  },

  async listOpportunities(search?: string): Promise<Opportunity[]> {
    const query = search ? `?search=${encodeURIComponent(search)}` : "";
    const data = await request<{ opportunities: any[] }>(`/api/opportunities${query}`);
    return data.opportunities.map(normalizeOpportunity);
  },

  async createOpportunity(data: {
    companyId: string;
    currency?: string;
    dealValue?: number;
    expectedCloseDate?: string;
    mainPersonId?: string;
    notes?: string;
    probability?: number;
    productService: string;
    stage?: Opportunity["stage"];
  }): Promise<Opportunity> {
    const result = await request<{ opportunity: any }>("/api/opportunities", { body: JSON.stringify(data), method: "POST" });
    return normalizeOpportunity(result.opportunity);
  },

  async listActivity(): Promise<ActivityRecord[]> {
    const data = await request<{ activity: any[] }>("/api/activity");
    return data.activity.map(normalizeActivity);
  },

  async search(query: string): Promise<SearchResponse> {
    if (!query.trim()) return { companies: [], people: [] };
    const data = await request<{ companies: any[]; people: any[] }>(`/api/search?q=${encodeURIComponent(query)}`);
    return {
      companies: data.companies.map(normalizeCompany),
      people: data.people.map(normalizePerson)
    };
  },


  async exportData(): Promise<Record<string, unknown>> {
    return request("/api/data/export");
  },

  async getCommunicationStatus(): Promise<CommunicationProviderStatus> {
    return request("/api/communications/status");
  },

  async listCommunicationMessages(filters: { provider?: string; direction?: string; search?: string } = {}): Promise<CommunicationMessage[]> {
    const params = new URLSearchParams();
    if (filters.provider) params.set("provider", filters.provider);
    if (filters.direction) params.set("direction", filters.direction);
    if (filters.search) params.set("search", filters.search);
    const query = params.toString() ? `?${params}` : "";
    const data = await request<{ messages: CommunicationMessage[] }>(`/api/communications/messages${query}`);
    return data.messages;
  },

  async sendCommunication(data: import("./types").SendCommunicationInput): Promise<{ message: CommunicationMessage; dryRun: boolean; sent: boolean }> {
    return request("/api/communications/send", { body: JSON.stringify(data), method: "POST" });
  },
  getCommunicationSettings(): CommunicationSettings {
    const stored = window.localStorage.getItem(COMMUNICATION_SETTINGS_KEY);
    if (!stored) return defaultCommunicationSettings;

    try {
      return { ...defaultCommunicationSettings, ...JSON.parse(stored) };
    } catch {
      return defaultCommunicationSettings;
    }
  },

  saveCommunicationSettings(settings: CommunicationSettings): CommunicationSettings {
    window.localStorage.setItem(COMMUNICATION_SETTINGS_KEY, JSON.stringify(settings));
    return settings;
  }
};












