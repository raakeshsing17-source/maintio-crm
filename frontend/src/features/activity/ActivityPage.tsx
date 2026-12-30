import { Activity, Search, MessageSquarePlus } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { ActivityComposer } from "./ActivityComposer";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/EmptyState";
import { PageHeader, Section } from "../../components/ui/Section";
import { api } from "../../lib/api";
import { formatDateTime, readable } from "../../lib/format";
import type { ActivityRecord } from "../../lib/types";

export function ActivityPage() {
  const [query, setQuery] = useState("");
  const [recording, setRecording] = useState(false);
  const [revision, setRevision] = useState(0);
  const [activity, setActivity] = useState<ActivityRecord[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const filteredActivity = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return activity;
    return activity.filter((item) =>
      [item.title, item.description, item.companyName, item.personName, item.type].some((value) => value?.toLowerCase().includes(term))
    );
  }, [activity, query]);

  useEffect(() => {
    api
      .listActivity()
      .then(setActivity)
      .catch((error) => setError(error instanceof Error ? error.message : "Activity could not be loaded."))
      .finally(() => setLoading(false));
  }, [revision]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Activity"
        title="CRM activity trail"
        subtitle="Conversations, outcomes, and completed work"
        actions={<Button variant="primary" onClick={() => setRecording(true)}><MessageSquarePlus size={16}/>Log activity</Button>}
      />
      {error ? <p className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}

      <Section title="Recent Activity" subtitle="Search by company, person, type, or description.">
        <div className="border-b border-slate-100 p-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="input pl-9" onChange={(event) => setQuery(event.target.value)} placeholder="Search activity..." value={query} />
          </div>
        </div>
        {loading ? (
          <EmptyState title="Loading activity" message="Fetching CRM activity from the local API." />
        ) : filteredActivity.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {filteredActivity.map((item) => (
              <div className="flex gap-3 px-4 py-4" key={item.id}>
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-700">
                  <Activity className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{readable(item.type)}</Badge>
                    <span className="text-xs text-slate-500">{formatDateTime(item.occurredAt ?? item.createdAt)}</span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-slate-950">{item.title}</p>
                  <Link className="text-xs text-emerald-700" to={item.personId ? `/people/${item.personId}` : item.companyId ? `/companies/${item.companyId}` : "/activity"}>{[item.companyName, item.personName].filter(Boolean).join(" · ")}</Link>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-500">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="No activity found" message="Important CRM actions will appear in this trail." />
        )}
      </Section>
      {recording && <ActivityComposer onClose={() => setRecording(false)} onSaved={() => setRevision(v => v + 1)}/>}
    </div>
  );
}
