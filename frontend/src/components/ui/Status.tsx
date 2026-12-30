import { Badge } from "./Badge";
import type { ContactStatus, DecisionLevel, FollowUpPriority, FollowUpStatus, OpportunityStage } from "../../lib/types";

export function PriorityBadge({ priority }: { priority: FollowUpPriority }) {
  const tone = priority === "urgent" ? "red" : priority === "high" ? "amber" : priority === "medium" ? "blue" : "slate";
  return <Badge tone={tone}>{label(priority)}</Badge>;
}

export function FollowUpStatusBadge({ status }: { status: FollowUpStatus }) {
  const tone = status === "completed" ? "green" : status === "cancelled" ? "slate" : "blue";
  return <Badge tone={tone}>{label(status)}</Badge>;
}

export function StageBadge({ stage }: { stage: OpportunityStage }) {
  const tone =
    stage === "won" ? "green" : stage === "lost" ? "red" : stage === "proposal" || stage === "negotiation" ? "amber" : "blue";
  return <Badge tone={tone}>{label(stage)}</Badge>;
}

export function ContactStatusBadge({ status }: { status: ContactStatus }) {
  const tone = status === "not_interested" ? "red" : status === "interested" || status === "demo_scheduled" ? "green" : "slate";
  return <Badge tone={tone}>{label(status)}</Badge>;
}

export function DecisionBadge({ decisionLevel }: { decisionLevel: DecisionLevel }) {
  const tone = decisionLevel === "decision_maker" ? "purple" : decisionLevel === "procurement" ? "amber" : "slate";
  return <Badge tone={tone}>{label(decisionLevel)}</Badge>;
}

function label(value: string) {
  return value
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
