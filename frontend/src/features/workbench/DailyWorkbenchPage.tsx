import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, ListChecks, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { PageHeader, Section } from "../../components/ui/Section";
import { api } from "../../lib/api";
import { formatDate, readable } from "../../lib/format";
import type { DailyWorkbenchResponse, FollowUp, ProspectQueueItem, ProspectStatus } from "../../lib/types";

const emptyWorkbench: DailyWorkbenchResponse = {
  overdueFollowUps: [],
  prospectBatch: [],
  prospectProductivity: { todayByStatus: {}, last7Days: [], rates: { contactRate: 0, conversionRate: 0, workedTotal: 0 } },
  queueSummary: {},
  todayFollowUps: []
};

function totalOpen(summary: DailyWorkbenchResponse["queueSummary"]) {
  return (summary.queued ?? 0) + (summary.selected_today ?? 0) + (summary.working ?? 0) + (summary.need_phone ?? 0) + (summary.call_later ?? 0);
}

function priorityTone(priority: FollowUp["priority"]) {
  if (priority === "urgent") return "red";
  if (priority === "high") return "amber";
  if (priority === "medium") return "blue";
  return "slate";
}

function prospectTone(status: ProspectStatus) {
  if (status === "converted") return "green";
  if (status === "contacted") return "blue";
  if (status === "need_phone" || status === "wrong_contact") return "red";
  if (status === "selected_today" || status === "working" || status === "call_later") return "amber";
  return "slate";
}

function FollowUpRow({ followUp }: { followUp: FollowUp }) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-950">{followUp.actionRequired}</p>
        <p className="mt-1 text-sm text-slate-500">
          {followUp.companyName ?? "Company"}{followUp.personName ? ` - ${followUp.personName}` : ""}
        </p>
        {followUp.notes ? <p className="mt-1 line-clamp-2 text-xs text-slate-500">{followUp.notes}</p> : null}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">
        <Badge tone={priorityTone(followUp.priority)}>{readable(followUp.priority)}</Badge>
        <span className="text-xs text-slate-500">{formatDate(followUp.dueDate)}</span>
      </div>
    </div>
  );
}

function ProspectRow({ prospect }: { prospect: ProspectQueueItem }) {
  return (
    <Link className="block min-w-0 px-4 py-3 transition hover:bg-slate-50" to="/prospects">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-950">{prospect.companyName}</p>
          <p className="mt-1 text-sm text-slate-500">{prospect.contactName || "Find contact"}{prospect.phone ? ` - ${prospect.phone}` : ""}</p>
          <p className="mt-1 text-xs text-slate-500">{prospect.location || "Location missing"}</p>
        </div>
        <Badge tone={prospectTone(prospect.status)}>{readable(prospect.status)}</Badge>
      </div>
    </Link>
  );
}

export function DailyWorkbenchPage() {
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<DailyWorkbenchResponse>(emptyWorkbench);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    try {
      setData(await api.getDailyWorkbench());
    } catch (error) {
      setError(error instanceof Error ? error.message : "Daily workbench could not be loaded.");
    }
  }

  useEffect(() => { void load(); }, []);

  async function selectToday() {
    setBusy(true);
    setError("");
    try {
      await api.selectProspectsForToday(20);
      await load();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not select prospects for today.");
    } finally {
      setBusy(false);
    }
  }

  const stats = useMemo(() => [
    { label: "Overdue", value: data.overdueFollowUps.length, tone: "red" as const },
    { label: "Due today", value: data.todayFollowUps.length, tone: "amber" as const },
    { label: "Prospect batch", value: data.prospectBatch.length, tone: "blue" as const },
        { label: "Open queue", value: totalOpen(data.queueSummary), tone: "green" as const },
    { label: "Worked 7 days", value: data.prospectProductivity?.rates.workedTotal ?? 0, tone: "blue" as const },
    { label: "Contact rate", value: `${data.prospectProductivity?.rates.contactRate ?? 0}%`, tone: "green" as const }
  ], [data]);

  return (
    <div className="space-y-5">
      <PageHeader
        actions={(
          <>
            <Button disabled={busy} onClick={() => void load()}><RefreshCw size={16} />Refresh</Button>
            <Button disabled={busy} onClick={() => void selectToday()} variant="primary"><ListChecks size={16} />Select 20 prospects</Button>
          </>
        )}
        eyebrow="Today"
        subtitle="A compact working screen for overdue follow-ups, today actions, and the next prospect batch."
        title="Daily Workbench"
      />
      {error ? <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div className="rounded-md border border-slate-200 bg-white p-4" key={stat.label}>
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{stat.label}</p>
              <Badge tone={stat.tone}>{stat.value ? "Open" : "Clear"}</Badge>
            </div>
            <p className="mt-2 text-3xl font-semibold text-slate-950">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
        <Section title="Overdue Follow-ups" subtitle="Handle these before new outreach.">
          {data.overdueFollowUps.length ? <div className="divide-y divide-slate-100">{data.overdueFollowUps.map((item) => <FollowUpRow followUp={item} key={item.id} />)}</div> : <EmptyState title="No overdue work" message="Nothing is slipping right now." />}
        </Section>
        <Section title="Today Follow-ups" subtitle="Calls, emails, WhatsApp messages, and planned next actions due today.">
          {data.todayFollowUps.length ? <div className="divide-y divide-slate-100">{data.todayFollowUps.map((item) => <FollowUpRow followUp={item} key={item.id} />)}</div> : <EmptyState title="No follow-ups due today" message="Use the prospect queue to build today's outreach batch." />}
        </Section>
      </div>

      <Section
        actions={<Link className="inline-flex min-h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50" to="/prospects">Open prospects <ArrowRight size={16} /></Link>}
        title="Prospect Batch"
        subtitle={`Today worked: ${(data.prospectProductivity?.todayByStatus.contacted ?? 0) + (data.prospectProductivity?.todayByStatus.converted ?? 0) + (data.prospectProductivity?.todayByStatus.need_phone ?? 0) + (data.prospectProductivity?.todayByStatus.call_later ?? 0) + (data.prospectProductivity?.todayByStatus.wrong_contact ?? 0)} rows. Saved prospects move into CRM; this batch shows the remaining queue.`}
      >
        {data.prospectBatch.length ? <div className="grid grid-cols-1 divide-y divide-slate-100 md:grid-cols-2 md:divide-x md:divide-y-0">{data.prospectBatch.map((item) => <ProspectRow key={item.id} prospect={item} />)}</div> : <EmptyState title="No prospects selected" message="Select 20 prospects to start today's batch." />}
      </Section>

      <div className="rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
        <div className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" /><p>Best daily flow: clear overdue work, complete today's follow-ups, select 20 queued prospects, then save each row as need phone, call later, contacted, or converted.</p></div>
      </div>
    </div>
  );
}

