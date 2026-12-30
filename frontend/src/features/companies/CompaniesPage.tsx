import { Archive, Building2, Plus, RotateCcw, Search } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { PageHeader, Section } from "../../components/ui/Section";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import type { Company } from "../../lib/types";

type CompanyForm = Pick<Company, "name" | "website" | "industry" | "location" | "notes">;

const emptyForm: CompanyForm = { industry: "", location: "", name: "", notes: "", website: "" };

export function CompaniesPage() {
  const [query, setQuery] = useState("");
  const [companies, setCompanies] = useState<Company[]>([]);
  const [editing, setEditing] = useState<Company | null>(null);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<CompanyForm>(emptyForm);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [lastArchived, setLastArchived] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadCompanies(search = query, archived = includeArchived) {
    setError("");
    try {
      setCompanies(await api.listCompanies(search, archived));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Companies could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadCompanies(query, includeArchived);
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [query, includeArchived]);

  function startAdd() {
    setEditing(null);
    setForm(emptyForm);
    setFormOpen(true);
  }

  function startEdit(company: Company) {
    setEditing(company);
    setForm({
      industry: company.industry ?? "",
      location: company.location ?? "",
      name: company.name,
      notes: company.notes ?? "",
      website: company.website ?? ""
    });
    setFormOpen(true);
  }

  async function submitCompany(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      if (editing) {
        await api.updateCompany(editing.id, form);
      } else {
        await api.createCompany(form);
      }
      setFormOpen(false);
      setForm(emptyForm);
      setEditing(null);
      await loadCompanies();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Company could not be saved.");
    }
  }

  async function archiveCompany(company: Company) {
    setError("");
    try {
      await api.archiveCompany(company.id);
      setLastArchived(company);
      await loadCompanies();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Company could not be archived.");
    }
  }

  async function restoreCompany(company: Company) {
    setError("");
    try {
      await api.restoreCompany(company.id);
      setLastArchived(null);
      await loadCompanies();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Company could not be restored.");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Companies"
        title="Target accounts"
        subtitle="Track each company, its facilities, decision makers, last activity, next follow-up, and active opportunities."
        actions={
          <Button onClick={startAdd} variant="primary">
            <Plus className="h-4 w-4" />
            Add company
          </Button>
        }
      />
      {error ? <p className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
      {lastArchived ? (
        <div className="flex flex-col gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <span>{lastArchived.name} was archived. It is retained and can be restored.</span>
          <Button className="border-amber-300 bg-white text-amber-900 hover:bg-amber-100" onClick={() => restoreCompany(lastArchived)}>
            <RotateCcw className="h-4 w-4" />
            Undo archive
          </Button>
        </div>
      ) : null}

      {formOpen ? (
        <Section title={editing ? "Edit Company" : "Add Company"} subtitle="Company name is enough. Add the rest when useful.">
          <form className="grid gap-3 p-4 md:grid-cols-2" onSubmit={submitCompany}>
            <input className="input" onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Company name" required value={form.name} />
            <input className="input" onChange={(event) => setForm({ ...form, industry: event.target.value })} placeholder="Industry" value={form.industry} />
            <input className="input" onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="Location" value={form.location} />
            <input className="input" onChange={(event) => setForm({ ...form, website: event.target.value })} placeholder="Website" value={form.website} />
            <textarea className="input min-h-24 md:col-span-2" onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Notes" value={form.notes} />
            <div className="flex gap-2 md:col-span-2">
              <Button type="submit" variant="primary">{editing ? "Save changes" : "Create company"}</Button>
              <Button onClick={() => setFormOpen(false)}>Cancel</Button>
            </div>
          </form>
        </Section>
      ) : null}

      <Section title="Company List" subtitle="Search by company, industry, or location. Archived records stay recoverable.">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row md:items-center md:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="input pl-9" onChange={(event) => setQuery(event.target.value)} placeholder="Search companies..." value={query} />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-600">
            <input checked={includeArchived} className="h-4 w-4 rounded border-slate-300" onChange={(event) => setIncludeArchived(event.target.checked)} type="checkbox" />
            Show archived
          </label>
        </div>

        {loading ? (
          <EmptyState title="Loading companies" message="Fetching accounts from the local CRM API." />
        ) : companies.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Industry</th>
                  <th>Location</th>
                  <th>Facilities</th>
                  <th>Contacts</th>
                  <th>Opportunities</th>
                  <th>Next follow-up</th>
                  <th>Last activity</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {companies.map((company) => (
                  <tr className={company.isArchived ? "bg-slate-50 text-slate-500" : ""} key={company.id}>
                    <td>
                      <Link className="font-medium text-slate-950 hover:text-emerald-700" to={`/companies/${company.id}`}>
                        {company.name}
                      </Link>
                      {company.parentCompanyName ? <p className="mt-1 text-xs text-slate-500">Under {company.parentCompanyName}</p> : null}
                      {company.isArchived ? <p className="mt-1 text-xs font-medium text-amber-700">Archived</p> : null}
                    </td>
                    <td>{company.industry || "Not set"}</td>
                    <td>{company.location || "Not set"}</td>
                    <td>{company.facilitiesCount || 0}</td>
                    <td>{company.peopleCount || 0}</td>
                    <td>{company.activeOpportunities || 0}</td>
                    <td>{formatDate(company.nextFollowUp)}</td>
                    <td>{company.lastActivity || "No activity"}</td>
                    <td>
                      <div className="flex gap-2">
                        <Button className="px-2" onClick={() => startEdit(company)}>Edit</Button>
                        {company.isArchived ? (
                          <Button className="px-2" onClick={() => restoreCompany(company)} title="Restore company">
                            <RotateCcw className="h-4 w-4" />
                          </Button>
                        ) : (
                          <Button className="px-2" onClick={() => archiveCompany(company)} title="Archive company">
                            <Archive className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState action={<Button onClick={startAdd}>Add company</Button>} message="Add the company name first. Industry, website, and notes can come later." title="No companies found" />
        )}
      </Section>

      <div className="rounded-md border border-slate-200 bg-white p-4">
        <div className="flex items-start gap-3">
          <Building2 className="mt-0.5 h-5 w-5 text-emerald-700" />
          <div>
            <p className="text-sm font-semibold text-slate-950">Quick entry flow</p>
            <p className="mt-1 text-sm text-slate-500">After adding a company, open its profile to add facilities, sub-companies, people, follow-ups, and opportunities.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
