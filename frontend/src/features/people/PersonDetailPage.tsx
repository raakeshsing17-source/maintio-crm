import { ArrowLeft, Mail, MessageCircle, Phone, Plus, Send, UserRound } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { PageHeader, Section } from "../../components/ui/Section";
import { ContactStatusBadge, DecisionBadge, PriorityBadge, StageBadge } from "../../components/ui/Status";
import { api } from "../../lib/api";
import { formatCurrency, formatDate, formatDateTime, localDateTime, readable } from "../../lib/format";
import type { FollowUp, FollowUpPriority, Interaction, InteractionType, Opportunity, Person } from "../../lib/types";

type PersonDetail = {
  followUps: FollowUp[];
  interactions: Interaction[];
  opportunities: Opportunity[];
  person?: Person;
};

type InteractionForm = {
  createFollowUp: boolean;
  date: string;
  followUpAction: string;
  followUpDueDate: string;
  followUpNotes: string;
  followUpPriority: FollowUpPriority;
  notes: string;
  outcome: string;
  subject: string;
  time: string;
  type: InteractionType;
};

type FollowUpForm = {
  actionRequired: string;
  dueDate: string;
  notes: string;
  priority: FollowUpPriority;
};

function dateOnly(date = new Date()) {
  return localDateTime(date.toISOString()).slice(0, 10);
}

function timeOnly(date = new Date()) {
  return date.toTimeString().slice(0, 5);
}

function dateAfter(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localDateTime(date.toISOString());
}

function newInteractionForm(type: InteractionType = "phone_call", subject = ""): InteractionForm {
  return {
    createFollowUp: false,
    date: dateOnly(),
    followUpAction: "",
    followUpDueDate: dateAfter(1),
    followUpNotes: "",
    followUpPriority: "medium",
    notes: "",
    outcome: "",
    subject,
    time: timeOnly(),
    type
  };
}

function newFollowUpForm(name = ""): FollowUpForm {
  return {
    actionRequired: name ? `Follow up with ${name}` : "",
    dueDate: dateAfter(1),
    notes: "",
    priority: "medium"
  };
}

export function PersonDetailPage() {
  const { personId = "" } = useParams();
  const [detail, setDetail] = useState<PersonDetail>();
  const [error, setError] = useState("");
  const [actionStatus, setActionStatus] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [interactionOpen, setInteractionOpen] = useState(false);
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [interactionForm, setInteractionForm] = useState<InteractionForm>(newInteractionForm());
  const [followUpForm, setFollowUpForm] = useState<FollowUpForm>(newFollowUpForm());

  useEffect(() => {
    loadPersonDetail();
  }, [personId]);

  async function loadPersonDetail() {
    try {
      setError("");
      setDetail(await api.getPersonDetail(personId));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Person could not be loaded.");
    }
  }

  function openInteractionForm(type: InteractionType = "phone_call", subject?: string) {
    const name = detail?.person?.name ?? "contact";
    setActionStatus("");
    setInteractionForm(newInteractionForm(type, subject ?? `Interaction with ${name}`));
    setInteractionOpen(true);
    setFollowUpOpen(false);
  }

  function openFollowUpForm() {
    setActionStatus("");
    setFollowUpForm(newFollowUpForm(detail?.person?.name));
    setFollowUpOpen(true);
    setInteractionOpen(false);
  }

  async function submitInteraction(event: FormEvent) {
    event.preventDefault();
    if (!detail?.person) return;

    setIsSaving(true);
    setActionStatus("");

    try {
      const date = new Date(`${interactionForm.date}T${interactionForm.time || "00:00"}`);
      await api.createInteraction({
        companyId: detail.person.companyId,
        date: date.toISOString(),
        nextFollowUp: interactionForm.createFollowUp
          ? {
              actionRequired: interactionForm.followUpAction || `Follow up with ${detail.person.name}`,
              dueDate: new Date(interactionForm.followUpDueDate).toISOString(),
              notes: interactionForm.followUpNotes,
              priority: interactionForm.followUpPriority
            }
          : undefined,
        notes: interactionForm.notes,
        outcome: interactionForm.outcome,
        personId: detail.person.id,
        subject: interactionForm.subject,
        type: interactionForm.type
      });
      setInteractionOpen(false);
      await loadPersonDetail();
      setActionStatus(interactionForm.createFollowUp ? "Interaction and follow-up saved." : "Interaction saved.");
    } catch (error) {
      setActionStatus(error instanceof Error ? error.message : "Interaction could not be saved.");
    } finally {
      setIsSaving(false);
    }
  }

  async function submitFollowUp(event: FormEvent) {
    event.preventDefault();
    if (!detail?.person) return;

    setIsSaving(true);
    setActionStatus("");

    try {
      await api.createFollowUp({
        actionRequired: followUpForm.actionRequired,
        companyId: detail.person.companyId,
        dueDate: new Date(followUpForm.dueDate).toISOString(),
        notes: followUpForm.notes,
        personId: detail.person.id,
        priority: followUpForm.priority
      });
      setFollowUpOpen(false);
      await loadPersonDetail();
      setActionStatus(`Follow-up created for ${formatDateTime(followUpForm.dueDate)}.`);
    } catch (error) {
      setActionStatus(error instanceof Error ? error.message : "Follow-up could not be created.");
    } finally {
      setIsSaving(false);
    }
  }

  function openContactLink(url: string) {
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function handleContactAction(type: InteractionType, url: string, subject: string) {
    openContactLink(url);
    openInteractionForm(type, subject);
  }

  if (!detail) {
    return <EmptyState title="Loading contact" message={error || "Fetching contact details from the local API."} />;
  }

  if (!detail.person) {
    return <EmptyState title="Person not found" message="The selected contact does not exist." />;
  }

  const phoneUrl = detail.person.phone ? `tel:${detail.person.phone}` : "";
  const whatsappNumber = detail.person.whatsapp || detail.person.phone || "";
  const whatsappUrl = whatsappNumber ? `https://wa.me/${whatsappNumber.replace(/\D/g, "")}` : "";
  const emailUrl = detail.person.email
    ? `mailto:${detail.person.email}?subject=${encodeURIComponent(`Follow up with ${detail.person.name}`)}`
    : "";
  const linkedinUrl = detail.person.linkedin
    ? detail.person.linkedin.startsWith("http")
      ? detail.person.linkedin
      : `https://${detail.person.linkedin}`
    : "";

  return (
    <div className="space-y-5">
      <Link className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-950" to="/people">
        <ArrowLeft className="h-4 w-4" />
        Back to people
      </Link>
      <PageHeader
        eyebrow="Contact"
        title={detail.person.name}
        subtitle={`${detail.person.designation || "Contact"} at ${detail.person.companyName || "company not set"}`}
        actions={
          <>
            <Button disabled={isSaving} onClick={() => openInteractionForm()} variant="primary">
              <Plus className="h-4 w-4" />
              Log interaction
            </Button>
            <Button disabled={isSaving} onClick={openFollowUpForm}>Create follow-up</Button>
          </>
        }
      />
      {actionStatus ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {actionStatus}
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <Section title="Contact Information">
          <div className="grid gap-3 p-4 text-sm sm:grid-cols-2">
            <Info label="Company" value={detail.person.companyName} link={`/companies/${detail.person.companyId}`} />
            <Info label="Designation" value={detail.person.designation} />
            <Info label="Phone numbers" value={detail.person.phoneNumbers?.length ? detail.person.phoneNumbers.join(", ") : detail.person.phone} />
            <Info label="WhatsApp" value={detail.person.whatsapp} />
            <Info label="Email" value={detail.person.email} />
            <Info label="LinkedIn" value={detail.person.linkedin} />
          </div>
          <div className="flex flex-wrap gap-2 border-t border-slate-100 p-4">
            <Button
              disabled={!phoneUrl || isSaving}
              onClick={() => handleContactAction("phone_call", phoneUrl, `Phone call with ${detail.person?.name}`)}
              title={phoneUrl ? "Call contact" : "Phone number not set"}
            >
              <Phone className="h-4 w-4" />
              Call
            </Button>
            <Button
              disabled={!whatsappUrl || isSaving}
              onClick={() => handleContactAction("whatsapp", whatsappUrl, `WhatsApp message with ${detail.person?.name}`)}
              title={whatsappUrl ? "Open WhatsApp" : "WhatsApp or phone number not set"}
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </Button>
            <Button
              disabled={!emailUrl || isSaving}
              onClick={() => handleContactAction("email", emailUrl, `Email with ${detail.person?.name}`)}
              title={emailUrl ? "Email contact" : "Email address not set"}
            >
              <Mail className="h-4 w-4" />
              Email
            </Button>
            <Button
              disabled={!linkedinUrl || isSaving}
              onClick={() => handleContactAction("linkedin", linkedinUrl, `LinkedIn outreach with ${detail.person?.name}`)}
              title={linkedinUrl ? "Open LinkedIn" : "LinkedIn URL not set"}
            >
              <Send className="h-4 w-4" />
              LinkedIn
            </Button>
          </div>
        </Section>

        <Section title="Contact Classification">
          <div className="space-y-4 p-4">
            <div className="flex flex-wrap gap-2">
              <DecisionBadge decisionLevel={detail.person.decisionLevel} />
              <ContactStatusBadge status={detail.person.contactStatus} />
            </div>
            <p className="text-sm text-slate-500">{detail.person.notes || "No notes added yet."}</p>
            <div className="rounded-md bg-slate-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Next action</p>
              <p className="mt-1 text-sm font-medium text-slate-900">{detail.person.nextAction || "No action planned"}</p>
            </div>
          </div>
        </Section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <Section title="Interaction Timeline">
          {detail.interactions.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {detail.interactions.map((interaction) => (
                <div className="flex gap-3 px-4 py-4" key={interaction.id}>
                  <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                    <UserRound className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge>{readable(interaction.type)}</Badge>
                      <span className="text-xs text-slate-500">{formatDateTime(interaction.date)}</span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-slate-950">{interaction.subject || "Interaction logged"}</p>
                    {interaction.notes ? <p className="mt-1 text-sm text-slate-500">{interaction.notes}</p> : null}
                    {interaction.outcome ? <p className="mt-2 text-sm text-emerald-700">Outcome: {interaction.outcome}</p> : null}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="No interactions yet" message="Logged calls, messages, emails, meetings, and notes will appear here." />
          )}
        </Section>

        <div className="space-y-5">
          <Section title="Pending Follow-ups">
            {detail.followUps.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {detail.followUps.map((followUp) => (
                  <div className="px-4 py-3" key={followUp.id}>
                    <div className="flex items-center gap-2">
                      <PriorityBadge priority={followUp.priority} />
                      <span className="text-xs text-slate-500">Due {formatDateTime(followUp.dueDate)}</span>
                    </div>
                    <p className="mt-2 text-sm font-medium text-slate-950">{followUp.actionRequired}</p>
                    {followUp.notes ? <p className="mt-1 text-sm text-slate-500">{followUp.notes}</p> : null}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No pending follow-ups" message="Create a follow-up to place this contact into your daily action list." />
            )}
          </Section>

          <Section title="Opportunities">
            <div className="divide-y divide-slate-100">
              {detail.opportunities.map((opportunity) => (
                <div className="px-4 py-3" key={opportunity.id}>
                  <StageBadge stage={opportunity.stage} />
                  <p className="mt-2 text-sm font-medium text-slate-950">{opportunity.productService}</p>
                  <p className="mt-1 text-sm text-slate-500">{formatCurrency(opportunity.dealValue, opportunity.currency)}</p>
                </div>
              ))}
            </div>
          </Section>
        </div>
      </div>

      {interactionOpen ? (
        <Modal title="Log Interaction" onClose={() => setInteractionOpen(false)}>
          <form className="grid gap-3 md:grid-cols-2" onSubmit={submitInteraction}>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Type
              <select className="input" onChange={(event) => setInteractionForm({ ...interactionForm, type: event.target.value as InteractionType })} value={interactionForm.type}>
                <option value="phone_call">Phone call</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="email">Email</option>
                <option value="linkedin">LinkedIn</option>
                <option value="meeting">Meeting</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Subject
              <input className="input" onChange={(event) => setInteractionForm({ ...interactionForm, subject: event.target.value })} placeholder="What happened?" required value={interactionForm.subject} />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Date
              <input className="input" onChange={(event) => setInteractionForm({ ...interactionForm, date: event.target.value })} required type="date" value={interactionForm.date} />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Time
              <input className="input" onChange={(event) => setInteractionForm({ ...interactionForm, time: event.target.value })} required type="time" value={interactionForm.time} />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700 md:col-span-2">
              Notes
              <textarea className="input min-h-24" onChange={(event) => setInteractionForm({ ...interactionForm, notes: event.target.value })} placeholder="Discussion details" value={interactionForm.notes} />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700 md:col-span-2">
              Outcome
              <input className="input" onChange={(event) => setInteractionForm({ ...interactionForm, outcome: event.target.value })} placeholder="Result or response" value={interactionForm.outcome} />
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700 md:col-span-2">
              <input checked={interactionForm.createFollowUp} className="h-4 w-4 rounded border-slate-300" onChange={(event) => setInteractionForm({ ...interactionForm, createFollowUp: event.target.checked })} type="checkbox" />
              Create next follow-up
            </label>
            {interactionForm.createFollowUp ? (
              <div className="grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 md:col-span-2 md:grid-cols-2">
                <label className="space-y-1 text-sm font-medium text-slate-700 md:col-span-2">
                  Action required
                  <input className="input" onChange={(event) => setInteractionForm({ ...interactionForm, followUpAction: event.target.value })} placeholder={`Follow up with ${detail.person.name}`} value={interactionForm.followUpAction} />
                </label>
                <label className="space-y-1 text-sm font-medium text-slate-700">
                  Follow-up date
                  <input className="input" onChange={(event) => setInteractionForm({ ...interactionForm, followUpDueDate: event.target.value })} required type="datetime-local" value={interactionForm.followUpDueDate} />
                </label>
                <label className="space-y-1 text-sm font-medium text-slate-700">
                  Priority
                  <select className="input" onChange={(event) => setInteractionForm({ ...interactionForm, followUpPriority: event.target.value as FollowUpPriority })} value={interactionForm.followUpPriority}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </label>
                <label className="space-y-1 text-sm font-medium text-slate-700 md:col-span-2">
                  Follow-up notes
                  <textarea className="input min-h-20" onChange={(event) => setInteractionForm({ ...interactionForm, followUpNotes: event.target.value })} value={interactionForm.followUpNotes} />
                </label>
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2 md:col-span-2">
              <Button disabled={isSaving} type="submit" variant="primary">Save interaction</Button>
              <Button disabled={isSaving} onClick={() => setInteractionOpen(false)}>Cancel</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {followUpOpen ? (
        <Modal title="Create Follow-up" onClose={() => setFollowUpOpen(false)}>
          <form className="grid gap-3 md:grid-cols-2" onSubmit={submitFollowUp}>
            <label className="space-y-1 text-sm font-medium text-slate-700 md:col-span-2">
              Action required
              <input className="input" onChange={(event) => setFollowUpForm({ ...followUpForm, actionRequired: event.target.value })} placeholder="What should you do next?" required value={followUpForm.actionRequired} />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Follow-up date
              <input className="input" onChange={(event) => setFollowUpForm({ ...followUpForm, dueDate: event.target.value })} required type="datetime-local" value={followUpForm.dueDate} />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Priority
              <select className="input" onChange={(event) => setFollowUpForm({ ...followUpForm, priority: event.target.value as FollowUpPriority })} value={followUpForm.priority}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700 md:col-span-2">
              Notes
              <textarea className="input min-h-24" onChange={(event) => setFollowUpForm({ ...followUpForm, notes: event.target.value })} placeholder="Context for this follow-up" value={followUpForm.notes} />
            </label>
            <div className="flex flex-wrap gap-2 md:col-span-2">
              <Button disabled={isSaving} type="submit" variant="primary">Create follow-up</Button>
              <Button disabled={isSaving} onClick={() => setFollowUpOpen(false)}>Cancel</Button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}

function Modal({ children, onClose, title }: { children: React.ReactNode; onClose: () => void; title: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/40 px-4 py-8">
      <div className="w-full max-w-2xl rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-lg font-semibold text-slate-950">{title}</h2>
          <button className="rounded-md px-2 py-1 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-950" onClick={onClose} type="button">
            Close
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function Info({ label, link, value }: { label: string; link?: string; value?: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      {link && value ? (
        <Link className="mt-1 block text-slate-800 hover:text-emerald-700" to={link}>
          {value}
        </Link>
      ) : (
        <p className="mt-1 text-slate-800">{value || "Not set"}</p>
      )}
    </div>
  );
}
