import { Archive, Plus, RotateCcw, Search } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { PageHeader, Section } from "../../components/ui/Section";
import { ContactStatusBadge } from "../../components/ui/Status";
import { api } from "../../lib/api";
import type { Company, ContactStatus, DecisionLevel, Person } from "../../lib/types";

type PersonForm = {
  companyId: string;
  contactStatus: ContactStatus;
  decisionLevel: DecisionLevel;
  department: string;
  designation: string;
  email: string;
  linkedin: string;
  name: string;
  notes: string;
  phoneNumbers: string[];
  whatsapp: string;
};

const emptyForm: PersonForm = {
  companyId: "",
  contactStatus: "new",
  decisionLevel: "unknown",
  department: "",
  designation: "",
  email: "",
  linkedin: "",
  name: "",
  notes: "",
  phoneNumbers: [""],
  whatsapp: ""
};

export function PeoplePage() {
  const [query, setQuery] = useState("");
  const [companies, setCompanies] = useState<Company[]>([]);
  const [editing, setEditing] = useState<Person | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState<PersonForm>(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [lastArchived, setLastArchived] = useState<Person | null>(null);
  const [loading, setLoading] = useState(true);
  const [people, setPeople] = useState<Person[]>([]);

  async function loadPeople(search = query, archived = includeArchived) {
    setError("");
    try {
      const [peopleResult, companiesResult] = await Promise.all([api.listPeople(search, archived), api.listCompanies()]);
      setPeople(peopleResult);
      setCompanies(companiesResult);
    } catch (error) {
      setError(error instanceof Error ? error.message : "People could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadPeople(query, includeArchived);
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [query, includeArchived]);

  function startAdd() {
    setEditing(null);
    setForm({ ...emptyForm, companyId: companies[0]?.id ?? "" });
    setFormOpen(true);
  }

  function startEdit(person: Person) {
    setEditing(person);
    setForm({
      companyId: person.companyId,
      contactStatus: person.contactStatus,
      decisionLevel: person.decisionLevel,
      department: person.department ?? "",
      designation: person.designation ?? "",
      email: person.email ?? "",
      linkedin: person.linkedin ?? "",
      name: person.name,
      notes: person.notes ?? "",
      phoneNumbers: person.phoneNumbers?.length ? person.phoneNumbers : [person.phone ?? ""],
      whatsapp: person.whatsapp ?? ""
    });
    setFormOpen(true);
  }

  async function submitPerson(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const phoneNumbers = form.phoneNumbers.map((phone) => phone.trim()).filter(Boolean);
      const personData = { ...form, phone: phoneNumbers[0] ?? "", phoneNumbers };
      if (editing) {
        const { companyId: _companyId, ...update } = personData;
        await api.updatePerson(editing.id, update);
      } else {
        await api.createPerson(personData);
      }
      setFormOpen(false);
      setEditing(null);
      setForm(emptyForm);
      await loadPeople();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Person could not be saved.");
    }
  }

  async function archivePerson(person: Person) {
    setError("");
    try {
      await api.archivePerson(person.id);
      setLastArchived(person);
      await loadPeople();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Person could not be archived.");
    }
  }

  async function restorePerson(person: Person) {
    setError("");
    try {
      await api.restorePerson(person.id);
      setLastArchived(null);
      await loadPeople();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Person could not be restored.");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="People"
        title="Contacts and decision makers"
        subtitle="Find plant heads, maintenance managers, engineering heads, purchase contacts, and influencers quickly."
        actions={
          <Button disabled={companies.length === 0} onClick={startAdd} variant="primary">
            <Plus className="h-4 w-4" />
            Add person
          </Button>
        }
      />
      {error ? <p className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
      {lastArchived ? (
        <div className="flex flex-col gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <span>{lastArchived.name} was archived. It is retained and can be restored.</span>
          <Button className="border-amber-300 bg-white text-amber-900 hover:bg-amber-100" onClick={() => restorePerson(lastArchived)}>
            <RotateCcw className="h-4 w-4" />
            Undo archive
          </Button>
        </div>
      ) : null}

      {formOpen ? (
        <Section title={editing ? "Edit Person" : "Add Person"} subtitle="Name and company are required. Everything else can be added later.">
          <form className="grid gap-3 p-4 md:grid-cols-2" onSubmit={submitPerson}>
            <input className="input" onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Name" required value={form.name} />
            <select className="input" disabled={Boolean(editing)} onChange={(event) => setForm({ ...form, companyId: event.target.value })} required value={form.companyId}>
              <option value="">Select company</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>{company.name}</option>
              ))}
            </select>
            <input className="input" onChange={(event) => setForm({ ...form, designation: event.target.value })} placeholder="Designation" value={form.designation} />
            <input className="input" onChange={(event) => setForm({ ...form, department: event.target.value })} placeholder="Department" value={form.department} />
            <div className="space-y-2 md:col-span-2">
              <span className="text-sm font-medium text-slate-700">Phone numbers</span>
              {form.phoneNumbers.map((phone, index) => <div className="flex gap-2" key={index}>
                <input className="input" onChange={(event) => setForm({ ...form, phoneNumbers: form.phoneNumbers.map((value, phoneIndex) => phoneIndex === index ? event.target.value : value) })} placeholder={index === 0 ? "Primary phone" : "Additional phone"} value={phone} />
                {index === form.phoneNumbers.length - 1 ? <Button aria-label="Add another phone number" className="shrink-0 px-3" onClick={() => setForm({ ...form, phoneNumbers: [...form.phoneNumbers, ""] })} title="Add another phone number"><Plus className="h-4 w-4" /></Button> : null}
                {form.phoneNumbers.length > 1 ? <Button aria-label={`Remove phone number ${index + 1}`} className="shrink-0 px-3" onClick={() => setForm({ ...form, phoneNumbers: form.phoneNumbers.filter((_, phoneIndex) => phoneIndex !== index) })} title="Remove phone number">×</Button> : null}
              </div>)}
              <p className="text-xs text-slate-500">The first number is used as the primary call and WhatsApp number.</p>
            </div>
            <input className="input" onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="Email" value={form.email} />
            <select className="input" onChange={(event) => setForm({ ...form, decisionLevel: event.target.value as DecisionLevel })} value={form.decisionLevel}>
              <option value="unknown">Unknown</option>
              <option value="decision_maker">Decision Maker</option>
              <option value="influencer">Influencer</option>
              <option value="user">User</option>
              <option value="procurement">Procurement</option>
            </select>
            <select className="input" onChange={(event) => setForm({ ...form, contactStatus: event.target.value as ContactStatus })} value={form.contactStatus}>
              <option value="new">New</option>
              <option value="contacted">Contacted</option>
              <option value="connected">Connected</option>
              <option value="interested">Interested</option>
              <option value="demo_scheduled">Demo Scheduled</option>
              <option value="proposal_sent">Proposal Sent</option>
              <option value="negotiation">Negotiation</option>
              <option value="not_interested">Not Interested</option>
            </select>
            <input className="input" onChange={(event) => setForm({ ...form, whatsapp: event.target.value })} placeholder="WhatsApp" value={form.whatsapp} />
            <input className="input" onChange={(event) => setForm({ ...form, linkedin: event.target.value })} placeholder="LinkedIn" value={form.linkedin} />
            <textarea className="input min-h-24 md:col-span-2" onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Notes" value={form.notes} />
            <div className="flex gap-2 md:col-span-2">
              <Button type="submit" variant="primary">{editing ? "Save changes" : "Create person"}</Button>
              <Button onClick={() => setFormOpen(false)}>Cancel</Button>
            </div>
          </form>
        </Section>
      ) : null}

      <Section title="People List" subtitle="Search by name, company, designation, email, or phone.">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row md:items-center md:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="input pl-9" onChange={(event) => setQuery(event.target.value)} placeholder="Search people..." value={query} />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-600">
            <input checked={includeArchived} className="h-4 w-4 rounded border-slate-300" onChange={(event) => setIncludeArchived(event.target.checked)} type="checkbox" />
            Show archived
          </label>
        </div>

        {loading ? (
          <EmptyState title="Loading people" message="Fetching contacts from the local CRM API." />
        ) : people.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Company</th>
                  <th>Designation</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>Status</th>
                  <th>Last interaction</th>
                  <th>Next action</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {people.map((person) => (
                  <tr className={person.isArchived ? "bg-slate-50 text-slate-500" : ""} key={person.id}>
                    <td>
                      <Link className="font-medium text-slate-950 hover:text-emerald-700" to={`/people/${person.id}`}>{person.name}</Link>
                      {person.isArchived ? <p className="mt-1 text-xs font-medium text-amber-700">Archived</p> : null}
                    </td>
                    <td>{person.companyName || "Not set"}</td>
                    <td>{person.designation || "Not set"}</td>
                    <td>{person.phoneNumbers?.length ? person.phoneNumbers.join(", ") : person.phone || "Not set"}</td>
                    <td>{person.email || "Not set"}</td>
                    <td><ContactStatusBadge status={person.contactStatus} /></td>
                    <td>{person.lastInteraction || "No interaction"}</td>
                    <td>{person.nextAction || "No action"}</td>
                    <td>
                      <div className="flex gap-2">
                        <Button className="px-2" onClick={() => startEdit(person)}>Edit</Button>
                        {person.isArchived ? (
                          <Button className="px-2" onClick={() => restorePerson(person)} title="Restore person"><RotateCcw className="h-4 w-4" /></Button>
                        ) : (
                          <Button className="px-2" onClick={() => archivePerson(person)} title="Archive person"><Archive className="h-4 w-4" /></Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState action={<Button onClick={startAdd}>Add person</Button>} message="Name and company are enough to create a contact." title="No people found" />
        )}
      </Section>
    </div>
  );
}
