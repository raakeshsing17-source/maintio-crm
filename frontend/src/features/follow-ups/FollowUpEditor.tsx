import { useEffect, useRef, useState, type FormEvent } from "react";
import { Save, X } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { api } from "../../lib/api";
import { localDateTime } from "../../lib/format";
import type { Company, Person, FollowUp, FollowUpPriority } from "../../lib/types";

export function FollowUpEditor({ followUp, onClose, onSaved }: { followUp?: FollowUp; onClose: () => void; onSaved: (saved: FollowUp) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [companyId, setCompanyId] = useState(followUp?.companyId ?? "");
  const [personId, setPersonId] = useState(followUp?.personId ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { ref.current?.showModal(); Promise.all([api.listCompanies(), api.listPeople()]).then(([c,p]) => {setCompanies(c);setPeople(p);}).catch(e => setError(e.message)); }, []);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (busy) return;
    const form = new FormData(e.currentTarget);
    const data = {companyId, personId: personId || undefined, actionRequired: String(form.get("actionRequired")).trim(), dueDate: new Date(String(form.get("dueDate"))).toISOString(), notes: String(form.get("notes")), priority: String(form.get("priority")) as FollowUpPriority};
    setBusy(true); setError("");
    try { const saved = followUp ? await api.updateFollowUp(followUp.id, data) : await api.createFollowUp(data); onSaved(saved); onClose(); }
    catch(e) {setError(e instanceof Error ? e.message : "Follow-up could not be saved.");}
    finally {setBusy(false);}
  }
  return <dialog ref={ref} onCancel={e => {e.preventDefault();if (!busy) onClose();}} className="w-[calc(100%-2rem)] max-w-xl max-h-[90vh] rounded-lg p-0 backdrop:bg-black/40">
    <div className="flex items-center justify-between border-b p-5"><h2 className="text-lg font-semibold">{followUp ? "Edit follow-up" : "New follow-up"}</h2><Button disabled={busy} aria-label="Close follow-up form" onClick={onClose}><X size={18}/></Button></div>
    <form className="grid gap-4 p-5 sm:grid-cols-2" onSubmit={save}>
      {error && <p role="alert" className="text-sm text-rose-700 sm:col-span-2">{error}</p>}
      <label>Company<select required disabled={!!followUp} className="input" value={companyId} onChange={e => {setCompanyId(e.target.value);setPersonId("");}}><option value="">Select company</option>{companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Contact<select disabled={!!followUp} className="input" value={personId} onChange={e => setPersonId(e.target.value)}><option value="">Company-level task</option>{people.filter(p => p.companyId === companyId).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label className="sm:col-span-2">Action required<input className="input" name="actionRequired" required defaultValue={followUp?.actionRequired}/></label>
      <label>Due date and time<input className="input" name="dueDate" type="datetime-local" required defaultValue={localDateTime(followUp?.dueDate)}/></label>
      <label>Priority<select className="input" name="priority" defaultValue={followUp?.priority ?? "medium"}>{["low","medium","high","urgent"].map(p => <option key={p}>{p}</option>)}</select></label>
      <label className="sm:col-span-2">Notes<textarea className="input min-h-24" name="notes" defaultValue={followUp?.notes}/></label>
      <div className="flex gap-2 sm:col-span-2"><Button disabled={busy} type="submit" variant="primary"><Save size={16}/>{busy ? "Saving..." : "Save follow-up"}</Button><Button disabled={busy} onClick={onClose}>Cancel</Button></div>
    </form>
  </dialog>;
}
