import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { AlertTriangle, BarChart3, CheckCircle2, Download, ListChecks, Plus, Search, Upload } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { PageHeader, Section } from "../../components/ui/Section";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { formatDateTime, readable } from "../../lib/format";
import type { FollowUpPriority, ImportBatch, ImportPreview, InteractionType, ProspectProductivity, ProspectQueueItem, ProspectStatus } from "../../lib/types";

const columns = ["Company", "Contact name", "Email", "Phone", "Designation", "Industry", "Location", "Notes"];
const keys = ["company", "name", "email", "phone", "designation", "industry", "location", "notes"];
const statusOptions: Array<{ label: string; value: "" | ProspectStatus }> = [
  { label: "All", value: "" },
  { label: "Queued", value: "queued" },
  { label: "Selected Today", value: "selected_today" },
  { label: "Working", value: "working" },
  { label: "Need Phone", value: "need_phone" },
  { label: "Wrong Contact", value: "wrong_contact" },
  { label: "Call Later", value: "call_later" },
  { label: "Skipped", value: "skipped" }
];

type Row = Record<string, string>;
type WorkForm = { companyName: string; contactName: string; designation: string; email: string; industry: string; interactionNotes: string; interactionSubject: string; interactionType: InteractionType; location: string; nextAction: string; nextActionDate: string; notes: string; outcome: string; phoneNumbers: string[]; priority: FollowUpPriority; status: Exclude<ProspectStatus, "queued"> };

const emptySummary = { call_later: 0, contacted: 0, converted: 0, need_phone: 0, queued: 0, selected_today: 0, skipped: 0, working: 0, wrong_contact: 0 };
const emptyAnalytics: ProspectProductivity = { todayByStatus: {}, last7Days: [], rates: { contactRate: 0, conversionRate: 0, workedTotal: 0 }, duplicateSummary: {} };


function workFormFrom(item: ProspectQueueItem): WorkForm {
  return {
    companyName: item.companyName,
    contactName: item.contactName ?? "",
    designation: item.designation ?? "",
    email: item.email ?? "",
    industry: item.industry ?? "",
    interactionNotes: "",
    interactionSubject: "",
    interactionType: "phone_call",
    location: item.location ?? "",
    nextAction: "",
    nextActionDate: item.callLaterAt?.slice(0, 10) ?? "",
    notes: item.notes ?? "",
    outcome: "",
    phoneNumbers: item.phoneNumbers?.length ? item.phoneNumbers : [item.phone ?? ""],
    priority: "medium",
    status: item.status === "queued" ? "selected_today" : item.status as WorkForm["status"]
  };
}

async function loadExcelJs() {
  const module = await import("exceljs");
  return (module.default ?? module) as typeof import("exceljs");
}

function cellText(cell: { text?: string; value?: unknown }) {
  if (typeof cell.text === "string" && cell.text.trim()) return cell.text.trim();
  const value = cell.value;
  if (value === null || value === undefined) return "";
  if (typeof value === "object" && "text" in value && typeof value.text === "string") return value.text.trim();
  if (typeof value === "object" && "result" in value) return String(value.result ?? "").trim();
  return String(value).trim();
}
function parseCsv(text: string): Row[] {
  const rows: string[][] = [];
  let cell = "";
  let row: string[] = [];
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (char === '"' && quoted && next === '"') { cell += '"'; index += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) { row.push(cell.trim()); cell = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }

  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  const headers = rows.shift()?.map((header) => header.toLowerCase()) ?? [];
  if (!headers.includes("company")) throw new Error("CSV must include a Company column.");
  return rows.map((values, rowIndex) => {
    const output: Row = {};
    columns.forEach((column, index) => {
      const sourceIndex = headers.indexOf(column.toLowerCase());
      output[keys[index]] = sourceIndex >= 0 ? values[sourceIndex] ?? "" : "";
    });
    if (!output.company) throw new Error(`Row ${rowIndex + 2}: Company is required.`);
    return output;
  });
}

function QueueBadge({ status }: { status: ProspectStatus }) {
  const tone = status === "converted" ? "green" : status === "contacted" ? "blue" : status === "selected_today" || status === "working" || status === "call_later" ? "amber" : status === "skipped" || status === "wrong_contact" || status === "need_phone" ? "red" : "slate";
  return <Badge tone={tone}>{readable(status)}</Badge>;
}

function metric(label: string, value: number | string, tone: "blue" | "green" | "amber" | "red" | "slate" = "slate") {
  return <div className="rounded-md border border-slate-200 bg-white p-3" key={label}><div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p><Badge tone={tone}>{typeof value === "number" && value > 0 ? "Active" : "Clear"}</Badge></div><p className="mt-2 text-2xl font-semibold text-slate-950">{value}</p></div>;
}

export function ImportPage() {
  const [analytics, setAnalytics] = useState<ProspectProductivity>(emptyAnalytics);
  const [approvedDuplicateRows, setApprovedDuplicateRows] = useState<number[]>([]);
  const [batches, setBatches] = useState<ImportBatch[]>([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [savedCompanyId, setSavedCompanyId] = useState("");
  const [filename, setFilename] = useState("");
  const [fileType, setFileType] = useState<"xlsx" | "csv">("xlsx");
  const [items, setItems] = useState<ProspectQueueItem[]>([]);
  const [preview, setPreview] = useState<ImportPreview>();
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [selected, setSelected] = useState<ProspectQueueItem | null>(null);
  const [status, setStatus] = useState<"" | ProspectStatus>("selected_today");
  const [summary, setSummary] = useState(emptySummary);
  const [workForm, setWorkForm] = useState<WorkForm | null>(null);

  const duplicateRows = useMemo(() => preview?.results.filter((row) => row.action === "review") ?? [], [preview]);
  const visibleSummary = useMemo(() => [["Selected", summary.selected_today], ["Queued", summary.queued], ["Working", summary.working], ["Need phone", summary.need_phone], ["Call later", summary.call_later], ["Skipped", summary.skipped]], [summary]);

  async function loadQueue(search = query, selectedStatus = status) {
    setError("");
    try {
      const [queue, history, productivity] = await Promise.all([api.listProspectQueue({ search, status: selectedStatus || undefined }), api.listImportBatches(), api.getProspectAnalytics()]);
      setItems(queue.items);
      setSummary({ ...emptySummary, ...queue.summary });
      setBatches(history);
      setAnalytics({ ...emptyAnalytics, ...productivity });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Prospect queue could not be loaded.");
    }
  }

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadQueue(query, status), 250);
    return () => window.clearTimeout(timeout);
  }, [query, status]);

  async function template() {
    setBusy(true);
    setError("");
    try {
      const ExcelJS = await loadExcelJs();
      const book = new ExcelJS.Workbook();
      const sheet = book.addWorksheet("Prospects");
      sheet.columns = columns.map((header) => ({ header, width: header === "Notes" ? 48 : 25, style: { numFmt: "@" } }));
      sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
      sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF047857" } };
      sheet.views = [{ state: "frozen", ySplit: 1 }];
      const buffer = await book.xlsx.writeBuffer();
      const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "Maintio-Prospect-Queue-Template.xlsx";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Template download failed.");
    } finally {
      setBusy(false);
    }
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setPreview(undefined);
    setRows([]);
    setApprovedDuplicateRows([]);
    setError("");
    setDone(false);
    setFilename(file.name);
    try {
      if (file.size > 8 * 1024 * 1024) throw new Error("Choose a file under 8 MB.");
      const lowerName = file.name.toLowerCase();
      const extension = lowerName.endsWith(".csv") ? "csv" : lowerName.endsWith(".xlsx") || lowerName.endsWith(".xlsm") ? "xlsx" : "";
      if (!extension) throw new Error("Choose an .xlsx, .xlsm, or .csv file.");
      setFileType(extension);
      let parsed: Row[] = [];
      if (extension === "csv") parsed = parseCsv(await file.text());
      else {
        const ExcelJS = await loadExcelJs();
        const book = new ExcelJS.Workbook();
        const buffer = new Uint8Array(await file.arrayBuffer());
        try {
          await book.xlsx.load(buffer as unknown as Parameters<typeof book.xlsx.load>[0]);
        } catch {
          throw new Error("This Excel workbook could not be read. Please save it again as a standard .xlsx file or use the CRM template.");
        }
        const sheet = book.getWorksheet("Prospects") ?? book.getWorksheet("Contacts") ?? book.worksheets.find((worksheet) => worksheet.actualRowCount > 0) ?? book.worksheets[0];
        if (!sheet) throw new Error("Workbook has no worksheets.");
        const headers = new Map<string, number>();
        sheet.getRow(1).eachCell((cell, index) => {
          const header = cellText(cell).toLowerCase();
          if (header) headers.set(header, index);
        });
        if (!headers.has("company")) throw new Error("The first row must include a Company column.");
        sheet.eachRow((row, number) => {
          if (number === 1) return;
          const parsedRow: Row = {};
          columns.forEach((header, index) => {
            const cell = headers.has(header.toLowerCase()) ? row.getCell(headers.get(header.toLowerCase())!) : undefined;
            if (cell?.formula) throw new Error(`Row ${number}: replace formulas with plain values.`);
            parsedRow[keys[index]] = cell ? cellText(cell) : "";
          });
          if (Object.values(parsedRow).every((value) => !value)) return;
          if (!parsedRow.company) throw new Error(`Row ${number}: Company is required.`);
          parsed.push(parsedRow);
        });
      }
      parsed.forEach((row, index) => { if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) throw new Error(`Row ${index + 2}: invalid email address.`); });
      if (!parsed.length || parsed.length > 1000) throw new Error("Choose a file with 1 to 1000 data rows.");
      const importPreview = await api.importContacts(parsed, true, { filename: file.name, fileType: extension });
      setRows(parsed);
      setPreview(importPreview);
    } catch (error) {
      setError(error instanceof Error ? error.message : "File could not be read.");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  async function commit() {
    setBusy(true);
    setError("");
    try {
      setPreview(await api.importContacts(rows, false, { filename, fileType, approvedDuplicateRows }));
      setDone(true);
      setRows([]);
      setApprovedDuplicateRows([]);
      await loadQueue();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Import failed. No queue items were saved.");
    } finally {
      setBusy(false);
    }
  }

  async function selectToday() {
    setBusy(true);
    setError("");
    try {
      await api.selectProspectsForToday(20);
      setStatus("selected_today");
      await loadQueue("", "selected_today");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not select prospects for today.");
    } finally {
      setBusy(false);
    }
  }

  function toggleDuplicate(row: number) {
    setApprovedDuplicateRows((current) => current.includes(row) ? current.filter((item) => item !== row) : [...current, row]);
  }

  function selectItem(item: ProspectQueueItem) {
    setNotice("");
    setSavedCompanyId("");
    setSelected(item);
    setWorkForm(workFormFrom(item));
  }

  async function saveWork(promoteToCrm = false) {
    if (!selected || !workForm) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api.workProspect(selected.id, {
        ...workForm,
        phoneNumbers: workForm.phoneNumbers.map((phone) => phone.trim()).filter(Boolean),
        promoteToCrm
      });
      setSelected(null);
      setWorkForm(null);
      setSavedCompanyId(result.company?.id ?? "");
      setNotice(result.promoted ? (result.personId ? "Moved to Companies and People." : "Moved to Companies. Add a contact name there to create a People record.") : "Prospect marked as skipped.");
      await loadQueue();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Prospect could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  async function submitWork(event: FormEvent) {
    event.preventDefault();
    await saveWork(false);
  }

  return <div className="space-y-5">
    <PageHeader eyebrow="Data" title="Prospects" subtitle="Import raw lists, review duplicates, and work selected prospects. Saved CRM records leave this queue." actions={<><Button disabled={busy} onClick={() => void selectToday()} variant="primary"><ListChecks size={16}/>Select 20 today</Button><Button disabled={busy} onClick={() => void template()}><Download size={16}/>Template</Button></>}/>
    {error ? <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}
    {notice ? <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice} {savedCompanyId ? <Link className="underline" to={`/companies/${savedCompanyId}`}>Open company</Link> : null}</p> : null}

    <div className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
      <Section title="Upload Raw Data" subtitle="Preview first, then decide how duplicate rows should be handled.">
        <div className="space-y-3 p-4">
          <label className="block text-sm font-medium text-slate-700">Choose Excel or CSV<input disabled={busy} type="file" accept=".xlsx,.xlsm,.csv" onChange={(event) => void upload(event)} className="mt-2 block w-full text-sm" /></label>
          <p className="text-sm text-slate-500">Required: Company. Optional: Contact name, Email, Phone, Designation, Industry, Location, Notes. Maximum 1000 rows.</p>
          {filename ? <p className="text-sm text-slate-700">{filename}</p> : null}
          {busy ? <p role="status" className="text-sm text-slate-600">Processing...</p> : null}
        </div>
        {preview ? <div className="border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="text-sm">{preview.queued + approvedDuplicateRows.length} selected for queue · {duplicateRows.length} duplicate review · {preview.uniqueCompanies} unique</p>
            {done ? <span className="flex items-center gap-2 text-sm font-medium text-emerald-700"><CheckCircle2 size={18}/>Queued</span> : <Button disabled={busy || !rows.length} variant="primary" onClick={() => void commit()}><Upload size={16}/>Add selected rows</Button>}
          </div>
          {duplicateRows.length ? <div className="border-y border-amber-100 bg-amber-50/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-5 w-5 text-amber-600"/><div><p className="text-sm font-semibold text-amber-950">Duplicate review</p><p className="text-sm text-amber-800">Unchecked duplicate rows will be skipped. Checked rows are queued with duplicate evidence.</p></div></div>
              <div className="flex gap-2"><Button disabled={busy} onClick={() => setApprovedDuplicateRows(duplicateRows.map((row) => row.row))}>Select all</Button><Button disabled={busy} onClick={() => setApprovedDuplicateRows([])}>Clear</Button></div>
            </div>
            <div className="mt-3 max-h-56 overflow-auto rounded-md border border-amber-100 bg-white">
              <table className="data-table text-xs"><thead><tr><th>Queue?</th><th>Row</th><th>Company</th><th>Reason</th></tr></thead><tbody>{duplicateRows.map((row) => <tr key={row.row}><td><input checked={approvedDuplicateRows.includes(row.row)} onChange={() => toggleDuplicate(row.row)} type="checkbox" /></td><td>{row.row}</td><td>{row.company}</td><td>{row.duplicate?.reason ?? row.status}</td></tr>)}</tbody></table>
            </div>
          </div> : null}
          <div className="max-h-52 overflow-auto border-t border-slate-100"><table className="w-full text-left text-xs"><tbody>{preview.results.slice(0, 40).map((row) => <tr className="border-b border-slate-100" key={row.row}><td className="p-2">Row {row.row}</td><td className="p-2 font-medium text-slate-800">{row.company}</td><td className="p-2">{row.status}</td></tr>)}</tbody></table></div>
        </div> : null}
      </Section>

      <Section title="Prospect Productivity" subtitle="Work completed over the last seven days, including records moved to CRM.">
        <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
          {metric("Worked 7 days", analytics.rates.workedTotal, "blue")}
          {metric("Contact rate", `${analytics.rates.contactRate}%`, "green")}
          {metric("Convert rate", `${analytics.rates.conversionRate}%`, "amber")}
          {metric("Today contacted", analytics.todayByStatus.contacted ?? 0, "blue")}
          {metric("Today converted", analytics.todayByStatus.converted ?? 0, "green")}
          {metric("Duplicate queued", Object.entries(analytics.duplicateSummary ?? {}).filter(([key]) => key !== "none").reduce((total, [, value]) => total + value, 0), "amber")}
        </div>
        {analytics.last7Days.length ? <div className="border-t border-slate-100 p-4"><div className="space-y-2">{analytics.last7Days.map((day) => <div className="grid grid-cols-[8rem_1fr_auto] items-center gap-3 text-sm" key={day.day}><span className="text-slate-500">{new Date(day.day).toLocaleDateString()}</span><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.min(100, day.worked * 5)}%` }} /></div><span className="font-medium text-slate-900">{day.worked}</span></div>)}</div></div> : <EmptyState title="No prospect activity yet" message="Work a few prospects and this panel will show daily momentum." />}
      </Section>
    </div>

    <Section title="Queue Summary"><div className="grid gap-3 p-4 sm:grid-cols-3 xl:grid-cols-6">{visibleSummary.map(([label, count]) => <div className="rounded-md bg-slate-50 p-3" key={label}><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p><p className="mt-1 text-2xl font-semibold text-slate-950">{count}</p></div>)}</div></Section>

    <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
      <Section title="Work Queue" subtitle="Choose a prospect and save it to move it into CRM.">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row md:items-center md:justify-between"><div className="relative max-w-md flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/><input className="input pl-9" onChange={(event) => setQuery(event.target.value)} placeholder="Search queue..." value={query}/></div><select className="input max-w-52" onChange={(event) => setStatus(event.target.value as "" | ProspectStatus)} value={status}>{statusOptions.map((option) => <option key={option.label} value={option.value}>{option.label}</option>)}</select></div>
        {items.length ? <div className="divide-y divide-slate-100">{items.map((item) => <button className={`block w-full px-4 py-3 text-left hover:bg-slate-50 ${selected?.id === item.id ? "bg-emerald-50" : ""}`} key={item.id} onClick={() => selectItem(item)} type="button"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold text-slate-950">{item.companyName}</p><div className="flex flex-wrap gap-2"><QueueBadge status={item.status}/>{item.duplicateType ? <Badge tone="amber">Duplicate: {readable(item.duplicateType)}</Badge> : null}</div></div><p className="mt-1 text-sm text-slate-500">{item.contactName || "Contact not found yet"} {item.designation ? `- ${item.designation}` : ""}</p><p className="mt-1 text-xs text-slate-500">{item.location || "Location not set"} · Added {formatDateTime(item.createdAt)}</p>{item.duplicateReason ? <p className="mt-1 text-xs text-amber-700">Review note: {item.duplicateReason}</p> : null}</button>)}</div> : <EmptyState title="No prospects in this view" message="Upload a prospect file, select 20 for today, or change the filter."/>}
      </Section>

      <Section title={selected ? `Work: ${selected.companyName}` : "Work Selected Prospect"}>{workForm ? <form className="grid gap-3 p-4 md:grid-cols-2" onSubmit={submitWork}><input className="input md:col-span-2" onChange={(event) => setWorkForm({ ...workForm, companyName: event.target.value })} required value={workForm.companyName}/><input className="input" onChange={(event) => setWorkForm({ ...workForm, contactName: event.target.value })} placeholder="Contact name" value={workForm.contactName}/><input className="input" onChange={(event) => setWorkForm({ ...workForm, designation: event.target.value })} placeholder="Designation" value={workForm.designation}/><div className="space-y-2 md:col-span-2"><span className="text-sm font-medium text-slate-700">Phone numbers</span>{workForm.phoneNumbers.map((phone, index) => <div className="flex gap-2" key={index}><input className="input" onChange={(event) => setWorkForm({ ...workForm, phoneNumbers: workForm.phoneNumbers.map((value, phoneIndex) => phoneIndex === index ? event.target.value : value) })} placeholder={index === 0 ? "Primary phone" : "Additional phone"} value={phone}/>{index === workForm.phoneNumbers.length - 1 ? <Button aria-label="Add another phone number" className="shrink-0 px-3" onClick={() => setWorkForm({ ...workForm, phoneNumbers: [...workForm.phoneNumbers, ""] })} title="Add another phone number"><Plus size={16}/></Button> : null}{workForm.phoneNumbers.length > 1 ? <Button aria-label={`Remove phone number ${index + 1}`} className="shrink-0 px-3" onClick={() => setWorkForm({ ...workForm, phoneNumbers: workForm.phoneNumbers.filter((_, phoneIndex) => phoneIndex !== index) })} title="Remove phone number">×</Button> : null}</div>)}</div><input className="input" onChange={(event) => setWorkForm({ ...workForm, email: event.target.value })} placeholder="Email" value={workForm.email}/><input className="input" onChange={(event) => setWorkForm({ ...workForm, industry: event.target.value })} placeholder="Industry" value={workForm.industry}/><input className="input" onChange={(event) => setWorkForm({ ...workForm, location: event.target.value })} placeholder="Location" value={workForm.location}/><select className="input" onChange={(event) => setWorkForm({ ...workForm, status: event.target.value as WorkForm["status"] })} value={workForm.status}><option value="selected_today">Selected today</option><option value="working">Working</option><option value="need_phone">Need phone</option><option value="wrong_contact">Wrong contact</option><option value="call_later">Call later</option><option value="contacted">Contacted</option><option value="converted">Converted</option><option value="skipped">Skipped</option></select><select className="input" onChange={(event) => setWorkForm({ ...workForm, interactionType: event.target.value as InteractionType })} value={workForm.interactionType}><option value="phone_call">Phone call</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option><option value="linkedin">LinkedIn</option><option value="meeting">Meeting</option><option value="other">Other</option></select><input className="input md:col-span-2" onChange={(event) => setWorkForm({ ...workForm, interactionSubject: event.target.value })} placeholder="Interaction subject" value={workForm.interactionSubject}/><textarea className="input min-h-20 md:col-span-2" onChange={(event) => setWorkForm({ ...workForm, interactionNotes: event.target.value })} placeholder="What happened?" value={workForm.interactionNotes}/><input className="input md:col-span-2" onChange={(event) => setWorkForm({ ...workForm, outcome: event.target.value })} placeholder="Outcome" value={workForm.outcome}/><input className="input" onChange={(event) => setWorkForm({ ...workForm, nextAction: event.target.value })} placeholder="Next action" value={workForm.nextAction}/><input className="input" onChange={(event) => setWorkForm({ ...workForm, nextActionDate: event.target.value })} type="date" value={workForm.nextActionDate}/><select className="input" onChange={(event) => setWorkForm({ ...workForm, priority: event.target.value as FollowUpPriority })} value={workForm.priority}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option></select><textarea className="input min-h-20 md:col-span-2" onChange={(event) => setWorkForm({ ...workForm, notes: event.target.value })} placeholder="Company/contact notes" value={workForm.notes}/><p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800 md:col-span-2">Save work moves this prospect to Companies and People, with a follow-up when a next action and date are provided. A contact name is required for a People record. Skipped prospects without a next action remain in the queue.</p><div className="flex flex-wrap gap-2 md:col-span-2"><Button disabled={busy} type="submit" variant="primary"><ListChecks size={16}/>Save work</Button><Button disabled={busy} onClick={() => void saveWork(true)}>Save to CRM</Button><Button disabled={busy} onClick={() => { setSelected(null); setWorkForm(null); }}>Cancel</Button></div></form> : <EmptyState title="Select a prospect" message="Choose a row, then add research, contact result, or next action."/>}</Section>
    </div>

    <Section title="Import History">{batches.length ? <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Date</th><th>File</th><th>Rows</th><th>Queued</th><th>Skipped</th><th>Still in queue</th></tr></thead><tbody>{batches.map((batch) => <tr key={batch.id}><td>{formatDateTime(batch.createdAt)}</td><td>{batch.filename || batch.source || "Manual upload"}</td><td>{batch.rowCount}</td><td>{batch.queuedCount}</td><td>{batch.skippedCount}</td><td>{batch.currentQueueCount ?? 0}</td></tr>)}</tbody></table></div> : <EmptyState title="No import history" message="Prospect imports will appear here after the first queue upload."/>}</Section>
  </div>;
}



