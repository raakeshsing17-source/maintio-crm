import { Plus, Search } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { PageHeader, Section } from "../../components/ui/Section";
import { StageBadge } from "../../components/ui/Status";
import { api } from "../../lib/api";
import { formatCurrency, formatDate } from "../../lib/format";
import type { Company, Opportunity, OpportunityStage, Person } from "../../lib/types";

const today = new Date().toISOString().slice(0, 10);

export function OpportunitiesPage() {
  const [query, setQuery] = useState("");
  const [companies, setCompanies] = useState<Company[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    companyId: "",
    currency: "INR",
    dealValue: "",
    expectedCloseDate: today,
    mainPersonId: "",
    notes: "",
    probability: "10",
    productService: "",
    stage: "lead" as OpportunityStage
  });
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [people, setPeople] = useState<Person[]>([]);

  async function loadOpportunities(search = query) {
    setError("");
    try {
      const [opportunitiesResult, companiesResult, peopleResult] = await Promise.all([
        api.listOpportunities(search),
        api.listCompanies(),
        api.listPeople()
      ]);
      setOpportunities(opportunitiesResult);
      setCompanies(companiesResult);
      setPeople(peopleResult);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Opportunities could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadOpportunities(query);
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [query]);

  async function submitOpportunity(event: FormEvent) {
    event.preventDefault();
    try {
      await api.createOpportunity({
        companyId: form.companyId,
        currency: form.currency,
        dealValue: Number(form.dealValue || 0),
        expectedCloseDate: form.expectedCloseDate || undefined,
        mainPersonId: form.mainPersonId || undefined,
        notes: form.notes,
        probability: Number(form.probability || 0),
        productService: form.productService,
        stage: form.stage
      });
      setFormOpen(false);
      setForm({ companyId: "", currency: "INR", dealValue: "", expectedCloseDate: today, mainPersonId: "", notes: "", probability: "10", productService: "", stage: "lead" });
      await loadOpportunities();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Opportunity could not be created.");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Opportunities"
        title="Simple sales pipeline"
        subtitle="Track active sales opportunities by company, contact, stage, value, probability, and next action."
        actions={
          <Button onClick={() => setFormOpen(true)} variant="primary">
            <Plus className="h-4 w-4" />
            Add opportunity
          </Button>
        }
      />
      {error ? <p className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}

      {formOpen ? (
        <Section title="Add Opportunity" subtitle="Keep pipeline entry light. Product/service and company are enough to begin.">
          <form className="grid gap-3 p-4 md:grid-cols-2" onSubmit={submitOpportunity}>
            <select className="input" onChange={(event) => setForm({ ...form, companyId: event.target.value, mainPersonId: "" })} required value={form.companyId}>
              <option value="">Select company</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>{company.name}</option>
              ))}
            </select>
            <select className="input" onChange={(event) => setForm({ ...form, mainPersonId: event.target.value })} value={form.mainPersonId}>
              <option value="">No main contact</option>
              {people.filter((person) => person.companyId === form.companyId).map((person) => (
                <option key={person.id} value={person.id}>{person.name}</option>
              ))}
            </select>
            <input className="input md:col-span-2" onChange={(event) => setForm({ ...form, productService: event.target.value })} placeholder="Product/service" required value={form.productService} />
            <input className="input" onChange={(event) => setForm({ ...form, dealValue: event.target.value })} placeholder="Deal value" type="number" value={form.dealValue} />
            <input className="input" onChange={(event) => setForm({ ...form, currency: event.target.value })} placeholder="Currency" value={form.currency} />
            <select className="input" onChange={(event) => setForm({ ...form, stage: event.target.value as OpportunityStage })} value={form.stage}>
              <option value="lead">Lead</option>
              <option value="qualified">Qualified</option>
              <option value="contacted">Contacted</option>
              <option value="interested">Interested</option>
              <option value="demo">Demo</option>
              <option value="proposal">Proposal</option>
              <option value="negotiation">Negotiation</option>
            </select>
            <input className="input" max="100" min="0" onChange={(event) => setForm({ ...form, probability: event.target.value })} placeholder="Probability" type="number" value={form.probability} />
            <input className="input" onChange={(event) => setForm({ ...form, expectedCloseDate: event.target.value })} type="date" value={form.expectedCloseDate} />
            <textarea className="input min-h-24 md:col-span-2" onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Notes" value={form.notes} />
            <div className="flex gap-2 md:col-span-2">
              <Button type="submit" variant="primary">Create opportunity</Button>
              <Button onClick={() => setFormOpen(false)}>Cancel</Button>
            </div>
          </form>
        </Section>
      ) : null}

      <Section title="Opportunity List" subtitle="Keep pipeline information readable and light.">
        <div className="border-b border-slate-100 p-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className="input pl-9"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search opportunities..."
              value={query}
            />
          </div>
        </div>
        {loading ? (
          <EmptyState title="Loading opportunities" message="Fetching pipeline from the local CRM API." />
        ) : opportunities.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Contact</th>
                  <th>Product/service</th>
                  <th>Stage</th>
                  <th>Value</th>
                  <th>Probability</th>
                  <th>Expected close</th>
                  <th>Next action</th>
                  <th>Last activity</th>
                </tr>
              </thead>
              <tbody>
                {opportunities.map((opportunity) => (
                  <tr key={opportunity.id}>
                    <td>{opportunity.companyName}</td>
                    <td>{opportunity.mainPersonName || "Not set"}</td>
                    <td>{opportunity.productService}</td>
                    <td>
                      <StageBadge stage={opportunity.stage} />
                    </td>
                    <td>{formatCurrency(opportunity.dealValue, opportunity.currency)}</td>
                    <td>{opportunity.probability}%</td>
                    <td>{formatDate(opportunity.expectedCloseDate)}</td>
                    <td>{opportunity.nextAction || "No action"}</td>
                    <td>{opportunity.lastActivity || "No activity"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No opportunities found" message="Create an opportunity after the company and main contact are known." />
        )}
      </Section>
    </div>
  );
}
