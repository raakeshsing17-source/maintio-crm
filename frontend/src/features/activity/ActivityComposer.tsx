import { useEffect, useRef, useState, type FormEvent } from "react";
import { Save, X } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { api } from "../../lib/api";
import { localDateTime, readable } from "../../lib/format";
import type { Company, FollowUp, InteractionType, Person, FollowUpPriority } from "../../lib/types";

export function ActivityComposer({ followUp, initialType = "phone_call", onClose, onSaved }: {
  followUp?: FollowUp; initialType?: InteractionType; onClose: () => void; onSaved: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [companyId, setCompanyId] = useState(followUp?.companyId ?? "");
  const [personId, setPersonId] = useState(followUp?.personId ?? "");
  const [type, setType] = useState<InteractionType>(initialType);
  const [complete, setComplete] = useState(followUp?.status === "pending" && initialType !== "other");
  const [next, setNext] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
    Promise.all([api.listCompanies(), api.listPeople()]).then(([c, p]) => { setCompanies(c); setPeople(p); }).catch(e => setError(e.message));
  }, []);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true); setError("");
    try {
      await api.createInteraction({ companyId, personId: personId || undefined, type,
        completeFollowUpId: complete ? followUp?.id : undefined,
        date: new Date(String(form.get("date"))).toISOString(),
        subject: String(form.get("subject")).trim(), notes: String(form.get("notes")).trim(), outcome: String(form.get("outcome")).trim(),
        nextFollowUp: next ? { actionRequired: String(form.get("nextAction")).trim(), dueDate: new Date(String(form.get("dueDate"))).toISOString(), priority: String(form.get("priority")) as FollowUpPriority } : undefined
      });
      onSaved(); onClose();
    } catch (e) { setError(e instanceof Error ? e.message : "Activity could not be saved."); }
    finally { setBusy(false); }
  }
  return <dialog ref={dialog} onCancel={e => { e.preventDefault(); if (!busy) onClose(); }} className="w-[calc(100%-2rem)] max-w-2xl max-h-[90vh] rounded-lg p-0 backdrop:bg-black/40">
    <div className="flex items-center justify-between border-b p-5"><h2 className="text-lg font-semibold">Log activity</h2><Button aria-label="Close activity form" title="Close" disabled={busy} onClick={onClose}><X size={18}/></Button></div>
    <form onSubmit={save} className="grid gap-4 p-5 sm:grid-cols-2">
      {error && <p role="alert" className="text-sm text-rose-700 sm:col-span-2">{error}</p>}
      <label>Company<select className="input" required disabled={!!followUp || busy} value={companyId} onChange={e => { setCompanyId(e.target.value); setPersonId(""); }}><option value="">Select company</option>{companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Contact<select className="input" disabled={!!followUp || busy} value={personId} onChange={e => setPersonId(e.target.value)}><option value="">Company-level activity</option>{people.filter(p => p.companyId === companyId).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label>Activity type<select className="input" value={type} onChange={e => setType(e.target.value as InteractionType)}>{["phone_call", "whatsapp", "email", "linkedin", "meeting", "other"].map(t => <option key={t} value={t}>{t === "other" ? "Note / other" : readable(t)}</option>)}</select></label>
      <label>Occurred at<input className="input" name="date" type="datetime-local" defaultValue={localDateTime()} required /></label>
      <label className="sm:col-span-2">Subject<input className="input" name="subject" defaultValue={followUp?.actionRequired} required maxLength={300}/></label>
      <label className="sm:col-span-2">Conversation notes<textarea className="input min-h-28" name="notes" placeholder="Customer requirements, questions, and commitments" /></label>
      <label className="sm:col-span-2">Outcome<input className="input" name="outcome" placeholder="Connected, no answer, proposal requested..." /></label>
      {followUp?.status === "pending" && <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" checked={complete} onChange={e => setComplete(e.target.checked)}/>Mark this task completed</label>}
      <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" checked={next} onChange={e => setNext(e.target.checked)}/>Schedule next follow-up</label>
      {next && <><label className="sm:col-span-2">Next action<input className="input" name="nextAction" required placeholder="Call to confirm the demo" /></label><label>Follow-up date and time<input className="input" name="dueDate" type="datetime-local" required defaultValue={localDateTime(new Date(Date.now() + 86400000).toISOString())}/></label><label>Priority<select name="priority" className="input" defaultValue="medium">{["low", "medium", "high", "urgent"].map(p => <option key={p}>{p}</option>)}</select></label></>}
      <div className="flex gap-2 sm:col-span-2"><Button variant="primary" type="submit" disabled={busy}><Save size={16}/>{busy ? "Saving..." : "Save activity"}</Button><Button disabled={busy} onClick={onClose}>Cancel</Button></div>
    </form>
  </dialog>;
}
