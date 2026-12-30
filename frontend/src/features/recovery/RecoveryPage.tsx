import { useEffect, useMemo, useState } from "react";
import { ArchiveRestore, Download, RefreshCw, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { PageHeader, Section } from "../../components/ui/Section";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import type { Company, Person } from "../../lib/types";

type RecoveryTab = "companies" | "people";

export function RecoveryPage() {
  const [busyId, setBusyId] = useState("");
  const [companies, setCompanies] = useState<Company[]>([]);
  const [error, setError] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [tab, setTab] = useState<RecoveryTab>("companies");

  async function load() {
    setError("");
    try {
      const [companyRows, personRows] = await Promise.all([api.listCompanies("", true), api.listPeople("", true)]);
      setCompanies(companyRows.filter((company) => company.isArchived));
      setPeople(personRows.filter((person) => person.isArchived));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Recovery records could not be loaded.");
    }
  }

  useEffect(() => { void load(); }, []);

  async function exportData() {
    setBusyId("export");
    setError("");
    try {
      const data = await api.exportData();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `maintio-crm-export-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Sign in as admin before exporting CRM data.");
    } finally {
      setBusyId("");
    }
  }

  async function restoreCompany(id: string) {
    setBusyId(id);
    setError("");
    try {
      await api.restoreCompany(id);
      await load();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Company could not be restored.");
    } finally {
      setBusyId("");
    }
  }

  async function restorePerson(id: string) {
    setBusyId(id);
    setError("");
    try {
      await api.restorePerson(id);
      await load();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Person could not be restored.");
    } finally {
      setBusyId("");
    }
  }

  const stats = useMemo(() => [
    { label: "Archived companies", value: companies.length },
    { label: "Archived people", value: people.length }
  ], [companies.length, people.length]);

  return (
    <div className="space-y-5">
      <PageHeader
        actions={<><Button onClick={() => void exportData()}><Download size={16} />Export</Button><Button onClick={() => void load()}><RefreshCw size={16} />Refresh</Button></>}
        eyebrow="Safety"
        subtitle="Archived records stay recoverable, and full CRM export is protected by admin login."
        title="Recovery"
      />
      {error ? <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {stats.map((stat) => (
          <div className="rounded-md border border-slate-200 bg-white p-4" key={stat.label}>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{stat.label}</p>
            <p className="mt-2 text-3xl font-semibold text-slate-950">{stat.value}</p>
          </div>
        ))}
      </div>

      <Section title="Archived Records" actions={(
        <div className="inline-flex rounded-md border border-slate-200 bg-white p-1">
          <button className={`rounded px-3 py-1.5 text-sm font-medium ${tab === "companies" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-50"}`} onClick={() => setTab("companies")} type="button">Companies</button>
          <button className={`rounded px-3 py-1.5 text-sm font-medium ${tab === "people" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-50"}`} onClick={() => setTab("people")} type="button">People</button>
        </div>
      )}>
        {tab === "companies" ? (
          companies.length ? <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Company</th><th>Industry</th><th>Location</th><th>Updated</th><th></th></tr></thead><tbody>{companies.map((company) => <tr key={company.id}><td><Link className="font-medium text-slate-950 hover:text-emerald-700" to={`/companies/${company.id}`}>{company.name}</Link></td><td>{company.industry || "-"}</td><td>{company.location || "-"}</td><td>{formatDate(company.updatedAt)}</td><td className="text-right"><Button disabled={busyId === company.id} onClick={() => void restoreCompany(company.id)} variant="primary"><RotateCcw size={16} />Restore</Button></td></tr>)}</tbody></table></div> : <EmptyState title="No archived companies" message="Archived companies will appear here when you clean up records." />
        ) : (
          people.length ? <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Person</th><th>Company</th><th>Status</th><th>Updated</th><th></th></tr></thead><tbody>{people.map((person) => <tr key={person.id}><td><Link className="font-medium text-slate-950 hover:text-emerald-700" to={`/people/${person.id}`}>{person.name}</Link></td><td>{person.companyName || "-"}</td><td><Badge>{person.contactStatus}</Badge></td><td>{formatDate(person.updatedAt)}</td><td className="text-right"><Button disabled={busyId === person.id} onClick={() => void restorePerson(person.id)} variant="primary"><ArchiveRestore size={16} />Restore</Button></td></tr>)}</tbody></table></div> : <EmptyState title="No archived people" message="Archived people will appear here after cleanup." />
        )}
      </Section>
    </div>
  );
}
