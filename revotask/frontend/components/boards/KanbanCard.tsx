"use client";
import { memo, type DragEvent } from "react";
import { Avatar } from "@/components/shared/Avatar";
import { BaseBadge } from "@/components/shared/BaseBadge";
import { CardTags, DueDate } from "@/components/boards/CardBadges";
import { formatDate } from "@/lib/columnThemes";
import type { Card } from "@/types";
import { Calendar, GripVertical, Lock, MessageSquare } from "lucide-react";

type DragProps = {
  draggable: boolean;
  onDragStart: (e: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
  [attr: string]: unknown;
};

interface KanbanCardProps {
  card: Card;
  dragProps: DragProps;
  dragging: boolean;
  dimmed: boolean;
  onOpen: (cardId: string) => void;
}

function KanbanCardBase({ card, dragProps, dragging, dimmed, onOpen }: KanbanCardProps) {
  const done = !!card.completed_at;
  return (
    <div
      {...dragProps}
      role="button"
      tabIndex={0}
      aria-label={`Open card ${card.title}`}
      onClick={() => onOpen(card.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(card.id);
        }
      }}
      className={`${
        dragProps.draggable ? "cursor-grab active:cursor-grabbing" : "cursor-default opacity-90"
      } rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs transition-all duration-150 hover:border-slate-300 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30 ${
        dragging ? "opacity-40" : ""
      } ${dimmed ? "opacity-30" : ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 break-words text-sm font-medium text-slate-900">{card.title}</p>
        {dragProps.draggable ? (
          <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" strokeWidth={1.75} />
        ) : (
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" strokeWidth={1.75} />
        )}
      </div>
      {card.description && <p className="mt-1 line-clamp-2 break-words text-xs text-slate-500">{card.description}</p>}
      <div className="mt-2.5">
        <CardTags card={card} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
        <span className="flex min-w-0 items-center gap-1.5">
          {card.assignee ? <Avatar name={card.assignee.name} size="sm" /> : null}
          <span className="truncate">{card.assignee ? card.assignee.name : "Unassigned"}</span>
        </span>
        <BaseBadge tone={done ? "success" : "neutral"}>{done ? "Done" : "Open"}</BaseBadge>
      </div>
      <div className="mt-2 text-xs text-slate-500">
        <DueDate card={card} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-400">
        <span className="flex items-center gap-1.5">
          <Calendar className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          {formatDate(card.created_at)}
        </span>
        {card.comment_count !== undefined && (
          <BaseBadge aria-label={`${card.comment_count} comments`} className="gap-1">
            <MessageSquare className="h-4 w-4" strokeWidth={1.75} />
            {card.comment_count}
          </BaseBadge>
        )}
      </div>
    </div>
  );
}

export const KanbanCard = memo(KanbanCardBase);
