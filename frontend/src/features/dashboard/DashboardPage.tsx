import { CalendarPlus, CheckCircle2, MessageSquarePlus, StickyNote, UserRound, CalendarClock } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { PageHeader, Section } from "../../components/ui/Section";
import { PriorityBadge } from "../../components/ui/Status";
import { api } from "../../lib/api";
import { formatCurrency, formatDateTime } from "../../lib/format";
import type { DashboardResponse, FollowUp, InteractionType } from "../../lib/types";
import { ActivityComposer } from "../activity/ActivityComposer";
import { FollowUpEditor } from "../follow-ups/FollowUpEditor";

export function DashboardPage() {
  const [data, setData] = useState<DashboardResponse>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [record, setRecord] = useState<{ action?: FollowUp; type?: InteractionType } | null>(null);
  const [edit, setEdit] = useState<FollowUp | "new" | null>(null);
  async function load() {
    try { setData(await api.getDashboard()); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Dashboard could not be loaded."); }
  }
  useEffect(() => { void load(); }, []);
  async function complete(id: string) {
    setBusy(id);
    try { await api.completeFollowUp(id); await load(); }
    catch(e) { setError(e instanceof Error ? e.message : "Task could not be completed."); }
    finally { setBusy(""); }
  }
  const groups = data ? [{title: "Overdue", items: data.overdueActions}, {title: "Today", items: data.todaysActions}, {title: "Next 7 days", items: data.upcomingActions}] : [];
  return <div className="space-y-5">
    <PageHeader eyebrow="Dashboard" title="Daily sales workspace" subtitle={new Intl.DateTimeFormat("en-IN", {dateStyle: "full"}).format(new Date())}
      actions={<><Button variant="primary" onClick={() => setRecord({})}><MessageSquarePlus size={16}/>Log activity</Button><Button onClick={() => setEdit("new")}><CalendarPlus size={16}/>New follow-up</Button></>}/>
    {error && <p role="alert" className="text-rose-700">{error}</p>}
    {!data ? <EmptyState title="Loading dashboard" message={error || "Loading your next actions."}/> : <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[["Overdue", data.overdueActions.length], ["Today", data.todaysActions.length], ["Upcoming", data.upcomingActions.length], ["Pipeline", formatCurrency(data.opportunitySummary.totalEstimatedValue, data.opportunitySummary.currency)]].map(([label, value]) => <div className="border-b-2 border-emerald-600 bg-white p-4" key={label}><p className="text-sm text-gray-600">{label}</p><p className={`mt-2 break-words text-2xl font-semibold ${label === "Overdue" ? "text-rose-700" : "text-gray-950"}`}>{value}</p></div>)}
      </div>
      {groups.map(group => <Section key={group.title} title={`${group.title} (${group.items.length})`}>
        {group.items.length === 0 ? <p className="p-4 text-sm text-gray-500">No pending actions.</p> : group.items.map(action => <div key={action.id} className="flex flex-col gap-3 border-b border-gray-100 p-4 xl:flex-row xl:justify-between">
          <div className="min-w-0"><Link className="font-semibold text-emerald-800" to={`/companies/${action.companyId}`}>{action.companyName}</Link><p className="text-sm text-gray-500">{action.personName || "Company follow-up"}{action.designation ? ` · ${action.designation}` : ""}</p><p className="mt-2 font-medium break-words">{action.actionRequired}</p>{action.notes && <p className="mt-1 whitespace-pre-wrap text-sm text-gray-600">{action.notes}</p>}<div className="mt-2 flex flex-wrap items-center gap-2"><PriorityBadge priority={action.priority}/><span className="text-sm text-gray-600">{formatDateTime(action.dueDate)}</span></div></div>
          <div className="flex flex-wrap items-start gap-2"><Button disabled={busy === action.id} onClick={() => setRecord({action})}><MessageSquarePlus size={16}/>Log activity</Button><Button title="Complete task" aria-label="Complete task" disabled={busy === action.id} onClick={() => void complete(action.id)}><CheckCircle2 size={18}/></Button><Button title="Add note" aria-label="Add note" onClick={() => setRecord({action, type: "other"})}><StickyNote size={18}/></Button><Button title="Edit or reschedule" aria-label="Edit or reschedule" onClick={() => setEdit(action)}><CalendarClock size={18}/></Button><Link className="button-like" title="Open contact or company" aria-label="Open contact or company" to={action.personId ? `/people/${action.personId}` : `/companies/${action.companyId}`}><UserRound size={18}/></Link></div>
        </div>)}
      </Section>)}
      <Section title="Recent activity" actions={<Link to="/activity" className="text-sm text-emerald-700">View all</Link>}>
        {data.recentActivity.length ? data.recentActivity.map(item => <div key={item.id} className="border-b border-gray-100 p-4"><div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-semibold">{item.title}</p><span className="text-xs text-gray-500">{formatDateTime(item.createdAt)}</span></div><p className="text-xs text-emerald-700">{[item.companyName, item.personName].filter(Boolean).join(" · ")}</p><p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-600">{item.description}</p></div>) : <p className="p-4 text-sm text-gray-500">No activity recorded yet.</p>}
      </Section>
    </>}
    {record && <ActivityComposer followUp={record.action} initialType={record.type} onClose={() => setRecord(null)} onSaved={() => void load()}/>}
    {edit && <FollowUpEditor followUp={edit === "new" ? undefined : edit} onClose={() => setEdit(null)} onSaved={() => void load()}/>}
  </div>;
}
