"use client";
import { useState } from "react";
import { Avatar } from "@/components/shared/Avatar";
import { BaseBadge } from "@/components/shared/BaseBadge";
import { BaseButton } from "@/components/shared/BaseButton";
import type { ColumnWithCards } from "@/hooks/useDragAndDrop";
import { CardTags, DueDate, PriorityBadge, ReviewBadge } from "@/components/boards/CardBadges";
import { columnTheme, formatDate } from "@/lib/columnThemes";
import type { Card } from "@/types";
import { Calendar, ChevronDown, ChevronRight, MessageSquare, Plus } from "lucide-react";

interface ListViewProps {
  columns: ColumnWithCards[];
  matchIds: Set<string> | null;
  isAdmin: boolean;
  onOpenCard: (cardId: string) => void;
  onAddCard: (columnId: string) => void;
}

function Assignee({ card }: { card: Card }) {
  return card.assignee ? (
    <span className="flex min-w-0 items-center gap-2">
      <Avatar name={card.assignee.name} size="sm" />
      <span className="truncate">{card.assignee.name}</span>
    </span>
  ) : (
    <span className="text-slate-400">Unassigned</span>
  );
}

function Chat({ card }: { card: Card }) {
  return card.comment_count !== undefined ? (
    <BaseBadge aria-label={`${card.comment_count} comments`} className="gap-1">
      <MessageSquare className="h-4 w-4" strokeWidth={1.75} />
      {card.comment_count}
    </BaseBadge>
  ) : (
    <span className="text-slate-400">—</span>
  );
}

/** Grouped list: a table from `md` up, stacked task cards below it so nothing is cut off. */
export function ListView({ columns, matchIds, isAdmin, onOpenCard, onAddCard }: ListViewProps) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const dim = (id: string) => (matchIds !== null && !matchIds.has(id) ? "opacity-30" : "");

  return (
    <div className="space-y-4">
      {columns.length === 0 && <p className="text-slate-500">This board has no columns yet.</p>}
      {columns.map((column, index) => {
        const theme = columnTheme(index);
        const isCollapsed = collapsed.has(column.id);
        return (
          <section
            key={column.id}
            aria-label={column.name}
            className="overflow-hidden rounded-xl border border-slate-200/60 bg-slate-100/70"
          >
            <div className="flex items-center justify-between gap-2 px-3 py-2">
              <BaseButton
                variant="ghost"
                aria-expanded={!isCollapsed}
                aria-label={`${isCollapsed ? "Expand" : "Collapse"} ${column.name}`}
                className="min-w-0 flex-1 justify-start px-1"
                onClick={() => toggle(column.id)}
              >
                <span aria-hidden="true" className="text-slate-400">
                  {isCollapsed ? (
                    <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </span>
                <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${theme.dot}`} />
                <h2 className="truncate text-sm font-semibold text-slate-800">{column.name}</h2>
                <BaseBadge aria-label={`${column.cards.length} tasks`}>{column.cards.length}</BaseBadge>
              </BaseButton>
              {isAdmin && (
                <BaseButton variant="secondary" aria-label={`Add card to ${column.name}`} onClick={() => onAddCard(column.id)}>
                  <Plus className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  Add
                </BaseButton>
              )}
            </div>
            {!isCollapsed &&
              (column.cards.length === 0 ? (
                <p className="bg-white p-4 text-sm text-slate-500">No tasks in this column.</p>
              ) : (
                <>
                  <div className="hidden bg-white md:block">
                    <table className="w-full table-fixed text-left text-sm">
                      <thead className="border-y border-slate-200/70 text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                          <th scope="col" className="w-[17%] px-4 py-2 font-medium">Task Name</th>
                          <th scope="col" className="w-[17%] px-4 py-2 font-medium">Description</th>
                          <th scope="col" className="w-[9%] px-4 py-2 font-medium">Priority</th>
                          <th scope="col" className="w-[14%] px-4 py-2 font-medium">Assignee</th>
                          <th scope="col" className="w-[13%] px-4 py-2 font-medium">Due Date</th>
                          <th scope="col" className="w-[12%] px-4 py-2 font-medium">Created</th>
                          <th scope="col" className="w-[6%] px-4 py-2 font-medium">Chat</th>
                          <th scope="col" className="w-[12%] px-4 py-2 font-medium"><span className="sr-only">Details</span></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {column.cards.map((card) => (
                          <tr key={card.id} className={`hover:bg-slate-50 ${dim(card.id)}`}>
                            <td className="px-4 py-2.5 font-medium text-slate-900">
                              <span className="block truncate">{card.title}</span>
                              <span className="mt-1 flex flex-wrap gap-1">
                                {card.is_overdue && <BaseBadge tone="danger">Overdue</BaseBadge>}
                                <ReviewBadge status={card.review_status} />
                              </span>
                            </td>
                            <td className="truncate px-4 py-2.5 text-slate-500">{card.description || "—"}</td>
                            <td className="px-4 py-2.5"><PriorityBadge priority={card.priority} /></td>
                            <td className="px-4 py-2.5"><Assignee card={card} /></td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-slate-500"><DueDate card={card} /></td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-slate-500">
                              <span className="flex items-center gap-1.5">
                                <Calendar className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                                {formatDate(card.created_at)}
                              </span>
                            </td>
                            <td className="px-4 py-2.5"><Chat card={card} /></td>
                            <td className="px-4 py-2.5 text-right">
                              <BaseButton variant="secondary" aria-label={`Open card ${card.title}`} onClick={() => onOpenCard(card.id)}>
                                Open
                              </BaseButton>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <ul className="space-y-2 p-2 md:hidden">
                    {column.cards.map((card) => (
                      <li
                        key={card.id}
                        className={`rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs ${dim(card.id)}`}
                      >
                        <p className="break-words text-sm font-medium text-slate-900">{card.title}</p>
                        {card.description && (
                          <p className="mt-1 line-clamp-2 break-words text-xs text-slate-500">{card.description}</p>
                        )}
                        <div className="mt-2.5">
                          <CardTags card={card} />
                        </div>
                        <div className="mt-2 text-xs text-slate-500">
                          <DueDate card={card} />
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
                          <Assignee card={card} />
                          <span className="flex shrink-0 items-center gap-1.5">
                            <Calendar className="h-4 w-4" strokeWidth={1.75} />
                            {formatDate(card.created_at)}
                          </span>
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <Chat card={card} />
                          <BaseButton variant="secondary" aria-label={`Open card ${card.title}`} onClick={() => onOpenCard(card.id)}>
                            Open
                          </BaseButton>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              ))}
          </section>
        );
      })}
    </div>
  );
}
