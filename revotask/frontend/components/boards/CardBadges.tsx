import { CalendarClock } from "lucide-react";
import { BaseBadge, type BadgeTone } from "@/components/shared/BaseBadge";
import { formatDate } from "@/lib/columnThemes";
import type { Card, Priority, ReviewStatus } from "@/types";

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};
const PRIORITY_TONE: Record<Priority, BadgeTone> = {
  low: "neutral",
  medium: "info",
  high: "warning",
  urgent: "danger",
};

export const REVIEW_LABEL: Record<Exclude<ReviewStatus, "none">, string> = {
  in_review: "In Review",
  changes_requested: "Changes Requested",
  approved: "Approved",
};
const REVIEW_TONE: Record<Exclude<ReviewStatus, "none">, BadgeTone> = {
  in_review: "warning",
  changes_requested: "danger",
  approved: "success",
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  return <BaseBadge tone={PRIORITY_TONE[priority] ?? "neutral"}>{PRIORITY_LABEL[priority] ?? priority}</BaseBadge>;
}

export function ReviewBadge({ status }: { status: ReviewStatus }) {
  if (status === "none") return null;
  return <BaseBadge tone={REVIEW_TONE[status]}>{REVIEW_LABEL[status]}</BaseBadge>;
}

export function DueDate({ card }: { card: Pick<Card, "due_date" | "is_overdue"> }) {
  if (!card.due_date) return <span className="text-slate-400">No due date</span>;
  return (
    <span className={`flex items-center gap-1.5 ${card.is_overdue ? "text-rose-600" : ""}`}>
      <CalendarClock className="h-4 w-4 shrink-0" strokeWidth={1.75} />
      Due {formatDate(card.due_date)}
    </span>
  );
}

/** Priority, overdue and review tags shown on cards and list rows. */
export function CardTags({ card }: { card: Card }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <PriorityBadge priority={card.priority} />
      {card.is_overdue && <BaseBadge tone="danger">Overdue</BaseBadge>}
      <ReviewBadge status={card.review_status} />
    </div>
  );
}
