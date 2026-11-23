"use client";
import { memo, useEffect, useRef, useState, type DragEvent } from "react";
import { BaseBadge } from "@/components/shared/BaseBadge";
import { BaseButton } from "@/components/shared/BaseButton";
import type { ColumnWithCards } from "@/hooks/useDragAndDrop";
import { columnTheme } from "@/lib/columnThemes";
import type { Card } from "@/types";
import { KanbanCard } from "./KanbanCard";
import { ArrowLeft, ArrowRight, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";

type CardDragProps = Parameters<typeof KanbanCard>[0]["dragProps"];
type ColumnDragProps = {
  onDragOver: (e: DragEvent<HTMLElement>) => void;
  onDragLeave: (e: DragEvent<HTMLElement>) => void;
  onDrop: (e: DragEvent<HTMLElement>) => void;
};

interface KanbanColumnProps {
  column: ColumnWithCards;
  index: number;
  columnProps: ColumnDragProps;
  getCardProps: (card: Card) => CardDragProps;
  draggingId: string | null;
  isOver: boolean;
  matchIds: Set<string> | null;
  onOpenCard: (cardId: string) => void;
  onAddCard: (columnId: string) => void;
  isAdmin: boolean;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onRename: (column: ColumnWithCards) => void;
  onMove: (columnId: string, direction: -1 | 1) => void;
  onDelete: (column: ColumnWithCards) => void;
}

const ICON_BUTTON = "h-7! w-7! min-h-0! min-w-0! p-0!";

/** Admin-only overflow menu. Closes on outside click, Escape, or after an action. */
function ColumnActionsMenu({
  column,
  onRename,
  onDelete,
}: {
  column: ColumnWithCards;
  onRename: (column: ColumnWithCards) => void;
  onDelete: (column: ColumnWithCards) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = (action: (column: ColumnWithCards) => void) => {
    setOpen(false);
    action(column);
  };

  return (
    <div ref={ref} className="relative">
      <BaseButton
        variant="ghost"
        aria-label="Column actions"
        aria-haspopup="menu"
        aria-expanded={open}
        className={ICON_BUTTON}
        onClick={() => setOpen((v) => !v)}
      >
        <MoreHorizontal className="h-4 w-4 shrink-0" strokeWidth={1.75} />
      </BaseButton>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1 w-40 rounded-xl border border-slate-200/90 bg-white py-1.5 shadow-lg"
        >
          <BaseButton
            variant="ghost"
            role="menuitem"
            aria-label={`Rename ${column.name}`}
            className="h-9 w-full justify-start rounded-none px-3 font-normal"
            onClick={() => choose(onRename)}
          >
            <Pencil className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            Rename
          </BaseButton>
          <BaseButton
            variant="ghost"
            role="menuitem"
            aria-label={`Delete ${column.name}`}
            className="h-9 w-full justify-start rounded-none px-3 font-normal text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            onClick={() => choose(onDelete)}
          >
            <Trash2 className="h-4 w-4 shrink-0 text-rose-500" strokeWidth={1.75} />
            Delete
          </BaseButton>
        </div>
      )}
    </div>
  );
}

function KanbanColumnBase({
  column,
  index,
  columnProps,
  getCardProps,
  draggingId,
  isOver,
  matchIds,
  onOpenCard,
  onAddCard,
  isAdmin,
  canMoveLeft,
  canMoveRight,
  onRename,
  onMove,
  onDelete,
}: KanbanColumnProps) {
  const theme = columnTheme(index);
  return (
    <section
      {...columnProps}
      aria-label={column.name}
      className={`flex w-[84vw] shrink-0 snap-center flex-col rounded-xl border border-slate-200/60 bg-slate-100/70 p-3 sm:w-80 ${
        isOver ? "ring-2 ring-indigo-400" : ""
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2 px-1">
        <h2 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-800">
          <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${theme.dot}`} />
          <span className="truncate">{column.name}</span>
          <BaseBadge aria-label={`${column.cards.length} tasks`} className="shrink-0">
            {column.cards.length}
          </BaseBadge>
        </h2>
        <div className="flex shrink-0 items-center gap-0.5">
          <BaseButton
            variant="ghost"
            aria-label="Move column left"
            className={ICON_BUTTON}
            disabled={!canMoveLeft}
            onClick={() => onMove(column.id, -1)}
          >
            <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          </BaseButton>
          <BaseButton
            variant="ghost"
            aria-label="Move column right"
            className={ICON_BUTTON}
            disabled={!canMoveRight}
            onClick={() => onMove(column.id, 1)}
          >
            <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          </BaseButton>
          {isAdmin && <ColumnActionsMenu column={column} onRename={onRename} onDelete={onDelete} />}
        </div>
      </div>
      <div className="flex min-h-12 flex-1 flex-col gap-2.5">
        {column.cards.map((card) => (
          <KanbanCard
            key={card.id}
            card={card}
            dragProps={getCardProps(card)}
            dragging={draggingId === card.id}
            dimmed={matchIds !== null && !matchIds.has(card.id)}
            onOpen={onOpenCard}
          />
        ))}
      </div>
      {isAdmin && (
        <BaseButton variant="ghost" className="mt-3 w-full border border-dashed border-slate-300" onClick={() => onAddCard(column.id)}>
          <Plus className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          Add card
        </BaseButton>
      )}
    </section>
  );
}

export const KanbanColumn = memo(KanbanColumnBase);
