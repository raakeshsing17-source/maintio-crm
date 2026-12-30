import { useEffect, useState } from "react";
import { CalendarPlus, CheckCircle2, CalendarClock, MessageSquarePlus, X, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { PageHeader, Section } from "../../components/ui/Section";
import { PriorityBadge, FollowUpStatusBadge } from "../../components/ui/Status";
import { api } from "../../lib/api";
import { formatDateTime } from "../../lib/format";
import type { FollowUp } from "../../lib/types";
import { ActivityComposer } from "../activity/ActivityComposer";
import { FollowUpEditor } from "./FollowUpEditor";
type View = "today" | "overdue" | "upcoming" | "completed" | "all";

export function FollowUpsPage() {
  const [view, setView] = useState<View>("today");
  const [items, setItems] = useState<FollowUp[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const [edit, setEdit] = useState<FollowUp | "new" | null>(null);
  const [record, setRecord] = useState<FollowUp | null>(null);
  const [query, setQuery] = useState("");
  async function load() { try {setItems(await api.listFollowUps());setError("");} catch(e) {setError(e instanceof Error ? e.message : "Could not load follow-ups.");} finally {setLoading(false);} }
  useEffect(() => {void load();}, []);
  async function action(item: FollowUp, cancel = false) {
    setBusy(item.id);
    try { if(cancel) await api.cancelFollowUp(item.id); else await api.completeFollowUp(item.id); await load(); }
    catch(e) {setError(e instanceof Error ? e.message : "Task could not be updated.");}
    finally {setBusy("");}
  }
  const start = new Date(); start.setHours(0,0,0,0);
  const end = new Date(start); end.setDate(end.getDate()+1);
  const inView = (item: FollowUp, v: View) => v === "all" || (v === "completed" ? item.status === "completed" : item.status === "pending" && (v === "overdue" ? new Date(item.dueDate) < start : v === "upcoming" ? new Date(item.dueDate) >= end : new Date(item.dueDate) >= start && new Date(item.dueDate) < end));
  const filtered = items.filter(i => inView(i, view) && [i.actionRequired,i.companyName,i.personName,i.notes].join(" ").toLowerCase().includes(query.toLowerCase()));
  return <div className="space-y-5"><PageHeader eyebrow="Follow-ups" title="Next actions" subtitle="Customer commitments and scheduled work" actions={<Button variant="primary" onClick={() => setEdit("new")}><CalendarPlus size={16}/>New follow-up</Button>}/>
    {error && <p role="alert" className="text-rose-700">{error}</p>}
    <div className="flex flex-wrap gap-3 justify-between"><div role="tablist" aria-label="Follow-up views" className="flex flex-wrap gap-1">{(["today","overdue","upcoming","completed","all"] as View[]).map(v => <button type="button" role="tab" aria-selected={v === view} key={v} onClick={() => setView(v)} className={`rounded px-3 py-2 text-sm capitalize ${v === view ? "bg-emerald-700 text-white" : "bg-white text-gray-700"}`}>{v} ({items.filter(i => inView(i,v)).length})</button>)}</div><input className="input max-w-xs" aria-label="Search follow-ups" placeholder="Search follow-ups" value={query} onChange={e => setQuery(e.target.value)}/></div>
    <Section title={`${filtered.length} actions`}>{loading ? <p className="p-4">Loading...</p> : filtered.length === 0 ? <p className="p-4 text-gray-500">No follow-ups in this view.</p> : filtered.map(item => <div key={item.id} className="flex flex-col gap-3 border-b p-4 xl:flex-row xl:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><PriorityBadge priority={item.priority}/><FollowUpStatusBadge status={item.status}/><span className="text-sm">{formatDateTime(item.dueDate)}</span></div><p className="mt-2 font-semibold break-words">{item.actionRequired}</p><p className="text-sm text-gray-600">{item.companyName} · {item.personName || "Company-level task"}</p>{item.notes && <p className="mt-2 text-sm whitespace-pre-wrap">{item.notes}</p>}{item.completedAt && <p className="mt-2 text-xs text-emerald-700">Completed {formatDateTime(item.completedAt)}</p>}</div><div className="flex flex-wrap items-start gap-2">{item.status === "pending" && <><Button disabled={busy === item.id} onClick={() => setRecord(item)}><MessageSquarePlus size={16}/>Log activity</Button><Button title="Complete task" aria-label="Complete task" disabled={busy === item.id} onClick={() => void action(item)}><CheckCircle2 size={18}/></Button><Button title="Edit or reschedule" aria-label="Edit or reschedule" onClick={() => setEdit(item)}><CalendarClock size={18}/></Button><Button title="Cancel task" aria-label="Cancel task" disabled={busy === item.id} onClick={() => void action(item,true)}><X size={18}/></Button></>}<Link title="Open contact or company" aria-label="Open contact or company" className="button-like" to={item.personId ? `/people/${item.personId}` : `/companies/${item.companyId}`}><UserRound size={18}/></Link></div></div>)}</Section>
    {edit && <FollowUpEditor followUp={edit === "new" ? undefined : edit} onClose={() => setEdit(null)} onSaved={saved => {
      setView(new Date(saved.dueDate) < start ? "overdue" : new Date(saved.dueDate) >= end ? "upcoming" : "today");
      void load();
    }}/>}
    {record && <ActivityComposer followUp={record} onClose={() => setRecord(null)} onSaved={() => void load()}/>}
  </div>;
}
