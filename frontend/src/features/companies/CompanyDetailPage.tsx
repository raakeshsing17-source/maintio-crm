import { ArrowLeft, Building2, ExternalLink, Factory, Plus, Save } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { PageHeader, Section } from "../../components/ui/Section";
import { ContactStatusBadge, DecisionBadge, PriorityBadge, StageBadge } from "../../components/ui/Status";
import { api } from "../../lib/api";
import { formatCurrency, formatDate, formatDateTime, readable } from "../../lib/format";
import type { ActivityRecord, Company, CompanyFacility, FollowUp, Interaction, Opportunity, Person } from "../../lib/types";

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

type FacilityForm = Pick<CompanyFacility, "name" | "location" | "implementationStatus" | "notes">;
type CompanyForm = Pick<Company, "name" | "website" | "industry" | "location" | "notes">;

const emptyFacilityForm: FacilityForm = { implementationStatus: "not_started", location: "", name: "", notes: "" };
const emptySubCompanyForm: CompanyForm = { industry: "", location: "", name: "", notes: "", website: "" };

export function CompanyDetailPage() {
  const { companyId = "" } = useParams();
  const [detail, setDetail] = useState<CompanyDetail>();
  const [error, setError] = useState("");
  const [facilityForm, setFacilityForm] = useState<FacilityForm>(emptyFacilityForm);
  const [facilityOpen, setFacilityOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [subCompanyForm, setSubCompanyForm] = useState<CompanyForm>(emptySubCompanyForm);
  const [subCompanyOpen, setSubCompanyOpen] = useState(false);

  useEffect(() => {
    void loadCompanyDetail();
  }, [companyId]);

  async function loadCompanyDetail() {
    api
      .getCompanyDetail(companyId)
      .then(setDetail)
      .catch((error) => setError(error instanceof Error ? error.message : "Company could not be loaded."));
  }

  async function submitFacility(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setStatus("");

    try {
      await api.createCompanyFacility(companyId, facilityForm);
      setFacilityForm(emptyFacilityForm);
      setFacilityOpen(false);
      await loadCompanyDetail();
      setStatus("Facility saved to this company profile.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Facility could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function updateFacilityStatus(facility: CompanyFacility, implementationStatus: CompanyFacility["implementationStatus"]) {
    setSaving(true);
    setStatus("");

    try {
      await api.updateCompanyFacility(companyId, facility.id, { implementationStatus });
      await loadCompanyDetail();
      setStatus(`Facility status updated: ${facility.name}.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Facility status could not be updated.");
    } finally {
      setSaving(false);
    }
  }

  async function submitSubCompany(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setStatus("");

    try {
      await api.createSubCompany(companyId, subCompanyForm);
      setSubCompanyForm(emptySubCompanyForm);
      setSubCompanyOpen(false);
      await loadCompanyDetail();
      setStatus("Sub-company added under this parent company.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Sub-company could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  if (!detail) {
    return <EmptyState title="Loading company" message={error || "Fetching company details from the local API."} />;
  }

  if (!detail.company) {
    return <EmptyState title="Company not found" message="The selected company does not exist." />;
  }

  return (
    <div className="space-y-5">
      <Link className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-950" to="/companies">
        <ArrowLeft className="h-4 w-4" />
        Back to companies
      </Link>
      <PageHeader
        eyebrow="Company"
        title={detail.company.name}
        subtitle={detail.company.notes || "Company information, facilities, people, follow-ups, activities, and opportunities."}
        actions={
          <>
            <Button onClick={() => setFacilityOpen(true)} variant="primary">
              <Factory className="h-4 w-4" />
              Add facility
            </Button>
            <Button onClick={() => setSubCompanyOpen(true)}>
              <Building2 className="h-4 w-4" />
              Add sub-company
            </Button>
          </>
        }
      />
      {status ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{status}</p> : null}

      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <Section title="Company Information">
          <dl className="grid gap-3 p-4 text-sm sm:grid-cols-2">
            <Info label="Industry" value={detail.company.industry} />
            <Info label="Location" value={detail.company.location} />
            <Info label="Website" value={detail.company.website} link />
            <Info label="Parent company" value={detail.company.parentCompanyName} />
            <Info label="Facilities" value={String(detail.facilities.length)} />
            <Info label="Sub-companies" value={String(detail.childCompanies.length)} />
          </dl>
        </Section>

        <Section title="People Associated With Company">
          {detail.people.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {detail.people.map((person) => (
                <div className="px-4 py-3" key={person.id}>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <Link className="text-sm font-semibold text-slate-950 hover:text-emerald-700" to={`/people/${person.id}`}>
                        {person.name}
                      </Link>
                      <p className="mt-1 text-sm text-slate-500">
                        {person.designation || "Designation not set"} {person.department ? `- ${person.department}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <ContactStatusBadge status={person.contactStatus} />
                      <DecisionBadge decisionLevel={person.decisionLevel} />
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    Last: {person.lastInteraction || "No interaction"} | Next: {person.nextAction || "No action"}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="No people added" message="Add plant heads, maintenance managers, engineering heads, and purchase contacts for this company." />
          )}
        </Section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
        <Section title="Facilities" subtitle="Track where implementation is planned, piloted, or already live.">
          {facilityOpen ? (
            <form className="grid gap-3 border-b border-slate-100 p-4 md:grid-cols-2" onSubmit={submitFacility}>
              <input className="input" onChange={(event) => setFacilityForm({ ...facilityForm, name: event.target.value })} placeholder="Facility name" required value={facilityForm.name} />
              <input className="input" onChange={(event) => setFacilityForm({ ...facilityForm, location: event.target.value })} placeholder="Facility location" value={facilityForm.location} />
              <select className="input" onChange={(event) => setFacilityForm({ ...facilityForm, implementationStatus: event.target.value as FacilityForm["implementationStatus"] })} value={facilityForm.implementationStatus}>
                <option value="not_started">Not started</option>
                <option value="planned">Planned</option>
                <option value="pilot">Pilot</option>
                <option value="implemented">Implemented</option>
                <option value="on_hold">On hold</option>
              </select>
              <input className="input" onChange={(event) => setFacilityForm({ ...facilityForm, notes: event.target.value })} placeholder="Notes" value={facilityForm.notes} />
              <div className="flex gap-2 md:col-span-2">
                <Button disabled={saving} type="submit" variant="primary">
                  <Save className="h-4 w-4" />
                  Save facility
                </Button>
                <Button disabled={saving} onClick={() => setFacilityOpen(false)}>Cancel</Button>
              </div>
            </form>
          ) : null}
          {detail.facilities.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {detail.facilities.map((facility) => (
                <div className="grid gap-3 px-4 py-3 md:grid-cols-[1fr_auto]" key={facility.id}>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-950">{facility.name}</p>
                      <Badge tone={facility.implementationStatus === "implemented" ? "green" : facility.implementationStatus === "pilot" ? "amber" : "slate"}>
                        {readable(facility.implementationStatus)}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-slate-500">{facility.location || "Location not set"}</p>
                    {facility.notes ? <p className="mt-1 text-sm text-slate-500">{facility.notes}</p> : null}
                  </div>
                  <select className="input min-w-40" disabled={saving} onChange={(event) => updateFacilityStatus(facility, event.target.value as CompanyFacility["implementationStatus"])} value={facility.implementationStatus}>
                    <option value="not_started">Not started</option>
                    <option value="planned">Planned</option>
                    <option value="pilot">Pilot</option>
                    <option value="implemented">Implemented</option>
                    <option value="on_hold">On hold</option>
                  </select>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="No facilities yet" message="Add each plant or location so you can track exactly where rollout is happening." />
          )}
        </Section>

        <Section title="Sub-companies" subtitle="Use this for group companies, subsidiaries, or business units.">
          {subCompanyOpen ? (
            <form className="grid gap-3 border-b border-slate-100 p-4 md:grid-cols-2" onSubmit={submitSubCompany}>
              <input className="input" onChange={(event) => setSubCompanyForm({ ...subCompanyForm, name: event.target.value })} placeholder="Sub-company name" required value={subCompanyForm.name} />
              <input className="input" onChange={(event) => setSubCompanyForm({ ...subCompanyForm, industry: event.target.value })} placeholder="Industry" value={subCompanyForm.industry} />
              <input className="input" onChange={(event) => setSubCompanyForm({ ...subCompanyForm, location: event.target.value })} placeholder="Location" value={subCompanyForm.location} />
              <input className="input" onChange={(event) => setSubCompanyForm({ ...subCompanyForm, website: event.target.value })} placeholder="Website" value={subCompanyForm.website} />
              <textarea className="input min-h-20 md:col-span-2" onChange={(event) => setSubCompanyForm({ ...subCompanyForm, notes: event.target.value })} placeholder="Notes" value={subCompanyForm.notes} />
              <div className="flex gap-2 md:col-span-2">
                <Button disabled={saving} type="submit" variant="primary">Create sub-company</Button>
                <Button disabled={saving} onClick={() => setSubCompanyOpen(false)}>Cancel</Button>
              </div>
            </form>
          ) : null}
          {detail.childCompanies.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {detail.childCompanies.map((company) => (
                <div className="px-4 py-3" key={company.id}>
                  <Link className="text-sm font-semibold text-slate-950 hover:text-emerald-700" to={`/companies/${company.id}`}>
                    {company.name}
                  </Link>
                  <p className="mt-1 text-sm text-slate-500">{company.industry || "Industry not set"} | {company.location || "Location not set"}</p>
                  <p className="mt-1 text-xs text-slate-500">{company.facilitiesCount || 0} facilities | {company.peopleCount || 0} people</p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="No sub-companies" message="Add subsidiaries or business units when the account is split across companies." />
          )}
        </Section>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Section title="Activity History">
          <div className="divide-y divide-slate-100">
            {detail.interactions.map((interaction) => (
              <div className="px-4 py-3" key={interaction.id}>
                <Badge>{readable(interaction.type)}</Badge>
                <p className="mt-2 text-sm font-medium text-slate-950">{interaction.subject}</p>
                <p className="mt-1 text-xs text-slate-500">{formatDate(interaction.date)} with {interaction.personName}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Follow-ups">
          <div className="divide-y divide-slate-100">
            {detail.followUps.map((followUp) => (
              <div className="px-4 py-3" key={followUp.id}>
                <div className="flex items-center gap-2">
                  <PriorityBadge priority={followUp.priority} />
                  <span className="text-xs text-slate-500">Due {formatDateTime(followUp.dueDate)}</span>
                </div>
                <p className="mt-2 text-sm font-medium text-slate-950">{followUp.actionRequired}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Opportunities">
          <div className="divide-y divide-slate-100">
            {detail.opportunities.map((opportunity) => (
              <div className="px-4 py-3" key={opportunity.id}>
                <div className="flex items-center justify-between gap-2">
                  <StageBadge stage={opportunity.stage} />
                  <span className="text-sm font-semibold text-slate-950">{formatCurrency(opportunity.dealValue, opportunity.currency)}</span>
                </div>
                <p className="mt-2 text-sm text-slate-600">{opportunity.productService}</p>
              </div>
            ))}
          </div>
        </Section>
      </div>

      <Section title="Recent CRM Activity">
        {detail.activity.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {detail.activity.map((item) => (
              <div className="flex justify-between gap-4 px-4 py-3" key={item.id}>
                <div>
                  <p className="text-sm font-medium text-slate-950">{item.title}</p>
                  <p className="text-sm text-slate-500">{item.description}</p>
                </div>
                <span className="shrink-0 text-xs text-slate-400">{formatDateTime(item.createdAt)}</span>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="No company activity yet" message="Interactions and updates for this company will appear here." />
        )}
      </Section>
    </div>
  );
}

function Info({ label, link, value }: { label: string; link?: boolean; value?: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-1 text-slate-800">
        {link && value ? (
          <a className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-800" href={value}>
            {value}
            <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          value || "Not set"
        )}
      </dd>
    </div>
  );
}
