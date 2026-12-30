import { Mail, MessageCircle, Save, Send } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { PageHeader, Section } from "../../components/ui/Section";
import { api } from "../../lib/api";
import type { CommunicationProviderStatus, CommunicationSettings } from "../../lib/types";

export function SettingsPage() {
  const [settings, setSettings] = useState<CommunicationSettings>(() => api.getCommunicationSettings());
  const [providerStatus, setProviderStatus] = useState<CommunicationProviderStatus | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setSettings(api.getCommunicationSettings());
    api.getCommunicationStatus().then(setProviderStatus).catch((error) => setError(error instanceof Error ? error.message : "Provider status could not be loaded."));
  }, []);

  function submitSettings(event: FormEvent) {
    event.preventDefault();
    api.saveCommunicationSettings(settings);
    setStatus("Local communication preferences saved.");
  }

  const telegramUrl = settings.telegramUsername ? `https://t.me/${settings.telegramUsername.replace(/^@/, "")}` : "";
  const whatsappUrl = settings.whatsappSenderNumber ? `https://wa.me/${settings.whatsappSenderNumber.replace(/\D/g, "")}` : "";
  const emailUrl = settings.emailFromAddress ? `mailto:${settings.emailFromAddress}` : "";

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Settings"
        title="Communication hub"
        subtitle="Local preferences live here. Real provider credentials stay in backend environment variables."
      />
      {status ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{status}</p> : null}
      {error ? <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}

      <div className="grid gap-5 xl:grid-cols-[1fr_0.9fr]">
        <Section title="Local Preferences" subtitle="Used for quick links and daily update preferences on this browser.">
          <form className="grid gap-3 p-4 md:grid-cols-2" onSubmit={submitSettings}>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Email from name
              <input className="input" onChange={(event) => setSettings({ ...settings, emailFromName: event.target.value })} placeholder="Your name" value={settings.emailFromName} />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Email address
              <input className="input" onChange={(event) => setSettings({ ...settings, emailFromAddress: event.target.value })} placeholder="you@company.com" type="email" value={settings.emailFromAddress} />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              WhatsApp number
              <input className="input" onChange={(event) => setSettings({ ...settings, whatsappSenderNumber: event.target.value })} placeholder="+91 98765 43210" value={settings.whatsappSenderNumber} />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Telegram username
              <input className="input" onChange={(event) => setSettings({ ...settings, telegramUsername: event.target.value })} placeholder="@username" value={settings.telegramUsername} />
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700 md:col-span-2">
              <input checked={settings.notifyTodaySummary} className="h-4 w-4 rounded border-slate-300" onChange={(event) => setSettings({ ...settings, notifyTodaySummary: event.target.checked })} type="checkbox" />
              Daily pending-action summary
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700 md:col-span-2">
              <input checked={settings.notifyOverdue} className="h-4 w-4 rounded border-slate-300" onChange={(event) => setSettings({ ...settings, notifyOverdue: event.target.checked })} type="checkbox" />
              Overdue follow-up alerts
            </label>
            <div className="flex flex-wrap gap-2 md:col-span-2">
              <Button type="submit" variant="primary"><Save className="h-4 w-4" />Save settings</Button>
              <Button disabled={!emailUrl} onClick={() => window.open(emailUrl, "_blank", "noopener,noreferrer")}><Mail className="h-4 w-4" />Open email</Button>
              <Button disabled={!whatsappUrl} onClick={() => window.open(whatsappUrl, "_blank", "noopener,noreferrer")}><MessageCircle className="h-4 w-4" />Open WhatsApp</Button>
              <Button disabled={!telegramUrl} onClick={() => window.open(telegramUrl, "_blank", "noopener,noreferrer")}><Send className="h-4 w-4" />Open Telegram</Button>
            </div>
          </form>
        </Section>

        <Section actions={<Link className="inline-flex min-h-9 items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50" to="/messages"><Send className="h-4 w-4" />Open messages</Link>} title="Provider Status" subtitle={providerStatus?.sendEnabled ? "Live sending enabled by backend env." : "Safe mode: send attempts default to dry runs."}>
          <div className="space-y-3 p-4 text-sm">
            <ProviderRow configured={providerStatus?.providers.email.configured} label="SMTP email" requiredEnv={providerStatus?.providers.email.requiredEnv ?? []} />
            <ProviderRow configured={providerStatus?.providers.whatsapp.configured} label="WhatsApp Cloud API" requiredEnv={providerStatus?.providers.whatsapp.requiredEnv ?? []} webhook={providerStatus?.providers.whatsapp.webhookVerificationConfigured} />
            <ProviderRow configured={providerStatus?.providers.telegram.configured} label="Telegram Bot API" requiredEnv={providerStatus?.providers.telegram.requiredEnv ?? []} webhook={providerStatus?.providers.telegram.webhookVerificationConfigured} />
          </div>
        </Section>
      </div>
    </div>
  );
}

function ProviderRow({ configured, label, requiredEnv, webhook }: { configured?: boolean; label: string; requiredEnv: string[]; webhook?: boolean }) {
  return (
    <div className="rounded-md bg-slate-50 px-3 py-2">
      <div className="flex items-center justify-between gap-3">
        <span className="font-medium text-slate-700">{label}</span>
        <Badge tone={configured ? "green" : "amber"}>{configured ? "Ready" : "Needs env"}</Badge>
      </div>
      {typeof webhook === "boolean" ? <p className="mt-1 text-xs text-slate-500">Webhook verification: {webhook ? "configured" : "missing"}</p> : null}
      <p className="mt-1 break-words text-xs text-slate-500">{requiredEnv.join(", ")}</p>
    </div>
  );
}
