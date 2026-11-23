"use client";
import { useState, type FormEvent } from "react";
import { BaseButton } from "@/components/shared/BaseButton";
import { BaseModal } from "@/components/shared/BaseModal";
import { useAuth } from "@/context/AuthContext";
import { useDragAndDrop, type ColumnWithCards } from "@/hooks/useDragAndDrop";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { computeOrder } from "@/lib/ordering";
import { notify } from "@/lib/toast";
import type { Card } from "@/types";
import { KanbanColumn } from "./KanbanColumn";
import { ListView } from "./ListView";

export type BoardView = "kanban" | "list";

interface KanbanBoardProps {
  columns: ColumnWithCards[];
  setColumns: (next: ColumnWithCards[]) => void;
  isAdmin: boolean;
  matchIds: Set<string> | null;
  onOpenCard: (cardId: string) => void;
  view: BoardView;
  /** Column id the "New card" modal targets, or null when closed. Owned by the page so the toolbar can open it. */
  addTo: string | null;
  setAddTo: (columnId: string | null) => void;
}

export function KanbanBoard({ columns, setColumns, isAdmin, matchIds, onOpenCard, view, addTo, setAddTo }: KanbanBoardProps) {
  const { token } = useAuth();
  const handleError = useErrorHandler();
  const { draggingId, overColumnId, getCardProps, getColumnProps } = useDragAndDrop(columns, setColumns, isAdmin);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  const [renaming, setRenaming] = useState<ColumnWithCards | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleting, setDeleting] = useState<ColumnWithCards | null>(null);
  const [busy, setBusy] = useState(false);

  const openRename = (column: ColumnWithCards) => {
    setRenaming(column);
    setRenameValue(column.name);
  };

  const renameColumn = async (e: FormEvent) => {
    e.preventDefault();
    if (!renaming) return;
    setBusy(true);
    try {
      const updated = await apiClient<{ name: string }>(`/api/columns/${renaming.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({ name: renameValue.trim() }),
      });
      setColumns(columns.map((c) => (c.id === renaming.id ? { ...c, name: updated.name } : c)));
      setRenaming(null);
      notify.success("Column renamed");
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  };

  const deleteColumn = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await apiClient<{ id: string }>(`/api/columns/${deleting.id}`, token, { method: "DELETE" });
      setColumns(columns.filter((c) => c.id !== deleting.id));
      setDeleting(null);
      notify.success("Column deleted");
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  };

  const moveColumn = async (columnId: string, direction: -1 | 1) => {
    const from = columns.findIndex((c) => c.id === columnId);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= columns.length) return;
    const snapshot = columns;
    const siblings = columns.filter((c) => c.id !== columnId);
    const order = computeOrder(siblings, to);
    const moved = { ...columns[from], order };
    const next = [...siblings];
    next.splice(to, 0, moved);
    setColumns(next);
    try {
      const res = await apiClient<{ rebalanced: { id: string; order: number }[] }>(
        `/api/boards/${columns[from].board_id}/columns/reorder`,
        token,
        { method: "PATCH", body: JSON.stringify({ column_id: columnId, order }) },
      );
      if (res.rebalanced.length > 0) {
        const orders = new Map(res.rebalanced.map((r) => [r.id, r.order]));
        setColumns(next.map((c) => ({ ...c, order: orders.get(c.id) ?? c.order })));
      }
    } catch (err) {
      setColumns(snapshot);
      handleError(err);
    }
  };

  const closeAdd = () => {
    setAddTo(null);
    setTitle("");
  };

  const createCard = async (e: FormEvent) => {
    e.preventDefault();
    if (!addTo) return;
    setSaving(true);
    try {
      const card = await apiClient<Card>(`/api/columns/${addTo}/cards`, token, {
        method: "POST",
        body: JSON.stringify({ title: title.trim() }),
      });
      setColumns(columns.map((c) => (c.id === addTo ? { ...c, cards: [...c.cards, card] } : c)));
      closeAdd();
    } catch (err) {
      handleError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {view === "list" ? (
        <ListView columns={columns} matchIds={matchIds} isAdmin={isAdmin} onOpenCard={onOpenCard} onAddCard={setAddTo} />
      ) : (
        <>
      {columns.length === 0 && <p className="text-slate-500">This board has no columns yet.</p>}
      <div className="flex snap-x snap-mandatory items-start gap-4 overflow-x-auto pb-4 sm:snap-none sm:gap-5">
        {columns.map((column, index) => (
          <KanbanColumn
            key={column.id}
            column={column}
            index={index}
            columnProps={getColumnProps(column)}
            getCardProps={getCardProps}
            draggingId={draggingId}
            isOver={overColumnId === column.id}
            matchIds={matchIds}
            onOpenCard={onOpenCard}
            onAddCard={setAddTo}
            isAdmin={isAdmin}
            canMoveLeft={index > 0}
            canMoveRight={index < columns.length - 1}
            onRename={openRename}
            onMove={moveColumn}
            onDelete={setDeleting}
          />
        ))}
      </div>
        </>
      )}
      <BaseModal
        isOpen={addTo !== null}
        title="New card"
        onClose={closeAdd}
        footer={
          <>
            <BaseButton variant="secondary" onClick={closeAdd}>
              Cancel
            </BaseButton>
            <BaseButton type="submit" form="create-card-form" loading={saving} disabled={!title.trim()}>
              Create
            </BaseButton>
          </>
        }
      >
        <form id="create-card-form" onSubmit={createCard} className="space-y-3">
          <label className="block text-sm font-medium text-slate-700">
            Column
            <select
              value={addTo ?? ""}
              onChange={(e) => setAddTo(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
            >
              {columns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Title
            <input
              required
              maxLength={200}
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
            />
          </label>
        </form>
      </BaseModal>
      <BaseModal
        isOpen={renaming !== null}
        title="Rename column"
        onClose={() => setRenaming(null)}
        footer={
          <>
            <BaseButton variant="secondary" onClick={() => setRenaming(null)}>
              Cancel
            </BaseButton>
            <BaseButton type="submit" form="rename-column-form" loading={busy} disabled={!renameValue.trim()}>
              Save
            </BaseButton>
          </>
        }
      >
        <form id="rename-column-form" onSubmit={renameColumn}>
          <label className="block text-sm font-medium text-slate-700">
            Column name
            <input
              required
              maxLength={120}
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
            />
          </label>
        </form>
      </BaseModal>
      <BaseModal
        isOpen={deleting !== null}
        title="Delete column?"
        onClose={() => setDeleting(null)}
        footer={
          <>
            <BaseButton variant="secondary" onClick={() => setDeleting(null)}>
              Cancel
            </BaseButton>
            <BaseButton variant="destructive" loading={busy} onClick={deleteColumn}>
              Delete Column
            </BaseButton>
          </>
        }
      >
        <p className="text-sm text-slate-700">
          “{deleting?.name}” and its {deleting?.cards.length ?? 0} card(s) will be removed.
        </p>
      </BaseModal>
    </>
  );
}
