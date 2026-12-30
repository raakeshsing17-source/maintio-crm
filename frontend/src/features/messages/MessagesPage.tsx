import { Mail, MessageCircle, RefreshCw, Send } from "lucide-react";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { PageHeader, Section } from "../../components/ui/Section";
import { api } from "../../lib/api";
import { formatDateTime, readable } from "../../lib/format";
import type { CommunicationMessage, CommunicationProvider, CommunicationProviderStatus } from "../../lib/types";

const providers: Array<{ label: string; value: CommunicationProvider; icon: typeof MessageCircle }> = [
  { label: "WhatsApp", value: "whatsapp", icon: MessageCircle },
  { label: "Telegram", value: "telegram", icon: Send },
  { label: "Email", value: "email", icon: Mail }
];

const initialForm = {
  provider: "whatsapp" as CommunicationProvider,
  to: "",
  subject: "",
  body: "",
  dryRun: true
};

function statusTone(status: CommunicationMessage["status"]) {
  if (status === "sent" || status === "delivered" || status === "received") return "green";
  if (status === "failed") return "red";
  if (status === "dry_run") return "amber";
  return "slate";
}

function providerIcon(provider: CommunicationProvider) {
  return providers.find((item) => item.value === provider)?.icon ?? MessageCircle;
}

export function MessagesPage() {
  const [form, setForm] = useState(initialForm);
  const [messages, setMessages] = useState<CommunicationMessage[]>([]);
  const [status, setStatus] = useState<CommunicationProviderStatus | null>(null);
  const [filter, setFilter] = useState<"all" | CommunicationProvider>("all");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setError("");
    try {
      const [providerStatus, history] = await Promise.all([
        api.getCommunicationStatus(),
        api.listCommunicationMessages(filter === "all" ? {} : { provider: filter })
      ]);
      setStatus(providerStatus);
      setMessages(history);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Messages could not be loaded.");
    }
  }

  useEffect(() => { void load(); }, [filter]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    try {
      const response = await api.sendCommunication({
        provider: form.provider,
        to: form.to,
        subject: form.provider === "email" ? form.subject : undefined,
        body: form.body,
        dryRun: form.dryRun
      });
      setNotice(response.sent ? "Message sent and saved to history." : "Dry run saved to history. No provider message was sent.");
      setForm({ ...initialForm, provider: form.provider, dryRun: form.dryRun });
      await load();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Message could not be sent.");
      await load();
    } finally {
      setBusy(false);
    }
  }

  const providerCards = useMemo(() => providers.map((item) => ({ ...item, readiness: status?.providers[item.value] })), [status]);

  return (
    <div className="space-y-5">
      <PageHeader
        actions={<Button disabled={busy} onClick={() => void load()}><RefreshCw className="h-4 w-4" />Refresh</Button>}
        eyebrow="Communication"
        subtitle="Send WhatsApp, Telegram, and email through configured providers while keeping local CRM message history."
        title="Messages"
      />

      {notice ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p> : null}
      {error ? <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}

      <div className="grid gap-3 md:grid-cols-3">
        {providerCards.map((item) => {
          const Icon = item.icon;
          return (
            <div className="rounded-md border border-slate-200 bg-white p-4" key={item.value}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-950"><Icon className="h-4 w-4" />{item.label}</div>
                <Badge tone={item.readiness?.configured ? "green" : "amber"}>{item.readiness?.configured ? "Configured" : "Needs env"}</Badge>
              </div>
              <p className="mt-2 text-xs text-slate-500">Webhook: {item.readiness?.webhookVerificationConfigured ? "verified" : "not configured"}</p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
        <Section title="Compose" subtitle={status?.sendEnabled ? "Live sends are enabled. Use dry run for tests." : "Live sends are disabled, so submissions are saved as dry runs."}>
          <form className="grid gap-3 p-4" onSubmit={submit}>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Channel
              <select className="input" onChange={(event) => setForm({ ...form, provider: event.target.value as CommunicationProvider })} value={form.provider}>
                {providers.map((provider) => <option key={provider.value} value={provider.value}>{provider.label}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              To
              <input className="input" onChange={(event) => setForm({ ...form, to: event.target.value })} placeholder={form.provider === "email" ? "customer@company.com" : form.provider === "telegram" ? "chat id" : "919876543210"} value={form.to} />
            </label>
            {form.provider === "email" ? (
              <label className="space-y-1 text-sm font-medium text-slate-700">
                Subject
                <input className="input" onChange={(event) => setForm({ ...form, subject: event.target.value })} placeholder="Follow-up from Maintio" value={form.subject} />
              </label>
            ) : null}
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Message
              <textarea className="input min-h-36" onChange={(event) => setForm({ ...form, body: event.target.value })} placeholder="Write the message here..." value={form.body} />
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input checked={form.dryRun} className="h-4 w-4 rounded border-slate-300" onChange={(event) => setForm({ ...form, dryRun: event.target.checked })} type="checkbox" />
              Dry run only
            </label>
            <Button disabled={busy || !form.to.trim() || !form.body.trim()} type="submit" variant="primary"><Send className="h-4 w-4" />Save message</Button>
          </form>
        </Section>

        <Section title="Message History" subtitle="Outbound attempts, dry runs, provider failures, and inbound webhook messages.">
          <div className="flex flex-wrap gap-2 border-b border-slate-100 p-4">
            {(["all", "whatsapp", "telegram", "email"] as const).map((item) => (
              <button className={`rounded-md px-3 py-1.5 text-sm font-medium ${filter === item ? "bg-slate-950 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`} key={item} onClick={() => setFilter(item)} type="button">
                {readable(item)}
              </button>
            ))}
          </div>
          {messages.length ? (
            <div className="divide-y divide-slate-100">
              {messages.map((message) => {
                const Icon = providerIcon(message.provider);
                return (
                  <article className="p-4" key={message.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-950"><Icon className="h-4 w-4" />{readable(message.provider)} {readable(message.direction)}</div>
                      <div className="flex items-center gap-2"><Badge tone={statusTone(message.status)}>{readable(message.status)}</Badge><span className="text-xs text-slate-500">{formatDateTime(message.createdAt)}</span></div>
                    </div>
                    <p className="mt-2 text-sm text-slate-600">{message.subject ? `${message.subject} - ` : ""}{message.body}</p>
                    <p className="mt-2 text-xs text-slate-500">{message.direction === "outbound" ? `To ${message.to ?? "unknown"}` : `From ${message.from ?? "unknown"}`}{message.company?.name ? ` - ${message.company.name}` : ""}</p>
                    {message.errorMessage ? <p className="mt-2 text-xs font-medium text-rose-700">{message.errorMessage}</p> : null}
                  </article>
                );
              })}
            </div>
          ) : <EmptyState title="No messages yet" message="Dry-run a provider message to create the first history entry." />}
        </Section>
      </div>
    </div>
  );
}
