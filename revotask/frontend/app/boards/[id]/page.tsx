"use client";
import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { BoardAnalyticsPanel } from "@/components/boards/BoardAnalyticsPanel";
import { BoardMembersModal } from "@/components/boards/BoardMembersModal";
import { CardDetailModal } from "@/components/boards/CardDetailModal";
import { KanbanBoard, type BoardView } from "@/components/boards/KanbanBoard";
import { AppShell } from "@/components/layout/AppShell";
import { Avatar } from "@/components/shared/Avatar";
import { BaseBadge } from "@/components/shared/BaseBadge";
import { BaseButton } from "@/components/shared/BaseButton";
import { BaseModal } from "@/components/shared/BaseModal";
import { useAuth } from "@/context/AuthContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import type { ColumnWithCards } from "@/hooks/useDragAndDrop";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { notify } from "@/lib/toast";
import type { BoardDetail, BoardMember, Card, Column } from "@/types";
import { Kanban, List, Pencil, Plus, Search, Trash2, UserPlus } from "lucide-react";

function BoardPageContent() {
  const { id: boardId } = useParams<{ id: string }>();
  const router = useRouter();
  const { status, token } = useAuth();
  const handleError = useErrorHandler();
  const { setActiveBoard, renameBoard: syncBoardName, removeBoard } = useWorkspace();

  const [board, setBoard] = useState<BoardDetail | null>(null);
  const [columns, setColumns] = useState<ColumnWithCards[]>([]);
  const [members, setMembers] = useState<BoardMember[]>([]);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [showRename, setShowRename] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [showAddColumn, setShowAddColumn] = useState(false);
  const [columnName, setColumnName] = useState("");
  const [addingColumn, setAddingColumn] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [view, setView] = useState<BoardView>("kanban");
  const [addTo, setAddTo] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const debouncedQuery = useDebouncedValue(searchQuery.trim(), 300);
  const [result, setResult] = useState<{ q: string; ids: Set<string> } | null>(null);

  const isAdmin = board?.role === "admin";

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
  }, [status, router]);

  // Publish the open board so the sidebar and breadcrumb can show it.
  const toggleAnalytics = useCallback(() => setShowAnalytics((v) => !v), []);
  const openMembers = useCallback(() => setShowMembers(true), []);
  const boardName = board?.name;
  const boardRole = board?.role;
  useEffect(() => {
    if (!boardName || !boardRole) return;
    setActiveBoard({ id: boardId, name: boardName, role: boardRole, onToggleAnalytics: toggleAnalytics, onOpenMembers: openMembers });
  }, [boardId, boardName, boardRole, setActiveBoard, toggleAnalytics, openMembers]);
  useEffect(() => () => setActiveBoard(null), [setActiveBoard]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    // The board must render even when the members request fails.
    apiClient<BoardDetail>(`/api/boards/${boardId}`, token)
      .then((b) => {
        if (!active) return;
        setBoard(b);
        setColumns(b.columns);
      })
      .catch((err) => {
        if (active) handleError(err);
      });
    apiClient<BoardMember[]>(`/api/boards/${boardId}/members`, token)
      .then((m) => {
        if (active) setMembers(m);
      })
      .catch(() => {
        // Non-fatal: the member list stays empty.
      });
    return () => {
      active = false;
    };
  }, [boardId, token, handleError]);

  // Debounced server-side search. Late responses are aborted.
  useEffect(() => {
    if (!token || !debouncedQuery) return;
    const controller = new AbortController();
    apiClient<Card[]>(`/api/boards/${boardId}/cards?q=${encodeURIComponent(debouncedQuery)}`, token, {
      signal: controller.signal,
    })
      .then((cards) => setResult({ q: debouncedQuery, ids: new Set(cards.map((c) => c.id)) }))
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        handleError(err);
      });
    return () => controller.abort();
  }, [boardId, token, debouncedQuery, handleError]);

  // Everything is shown until results for the current query arrive.
  const matchIds = debouncedQuery && result?.q === debouncedQuery ? result.ids : null;
  const noMatches = matchIds !== null && matchIds.size === 0;

  const openCard = useCallback((cardId: string) => setSelectedCardId(cardId), []);
  const closeCard = useCallback(() => setSelectedCardId(null), []);

  const onCardUpdated = useCallback((card: Card) => {
    setColumns((prev) => {
      const current = prev.find((col) => col.cards.some((c) => c.id === card.id));
      if (current && current.id !== card.column_id) {
        // A review decision moved the card to another column.
        return prev.map((col) => {
          if (col.id === current.id) return { ...col, cards: col.cards.filter((c) => c.id !== card.id) };
          if (col.id === card.column_id) {
            const existing = current.cards.find((c) => c.id === card.id);
            return { ...col, cards: [...col.cards, { ...existing, ...card }] };
          }
          return col;
        });
      }
      return prev.map((col) =>
        col.cards.some((c) => c.id === card.id)
          ? { ...col, cards: col.cards.map((c) => (c.id === card.id ? { ...c, ...card } : c)) }
          : col,
      );
    });
  }, []);

  const onCardDeleted = useCallback((cardId: string) => {
    setColumns((prev) =>
      prev.map((col) =>
        col.cards.some((c) => c.id === cardId) ? { ...col, cards: col.cards.filter((c) => c.id !== cardId) } : col,
      ),
    );
  }, []);

  const closeAddColumn = () => {
    setShowAddColumn(false);
    setColumnName("");
  };

  const addColumn = async (e: FormEvent) => {
    e.preventDefault();
    const name = columnName.trim();
    if (!name) return;
    setAddingColumn(true);
    try {
      const column = await apiClient<Column>(`/api/boards/${boardId}/columns`, token, {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      setColumns((prev) => [...prev, { ...column, cards: [] }]);
      closeAddColumn();
      notify.success("Column added");
    } catch (err) {
      handleError(err);
    } finally {
      setAddingColumn(false);
    }
  };

  const openRename = () => {
    setRenameValue(board?.name ?? "");
    setShowRename(true);
  };

  const renameBoard = async (e: FormEvent) => {
    e.preventDefault();
    const name = renameValue.trim();
    if (!name) return;
    setRenaming(true);
    try {
      const updated = await apiClient<{ name: string }>(`/api/boards/${boardId}`, token, {
        method: "PATCH",
        body: JSON.stringify({ name }),
      });
      setBoard((prev) => (prev ? { ...prev, name: updated.name } : prev));
      syncBoardName(boardId, updated.name);
      setShowRename(false);
      notify.success("Board renamed");
    } catch (err) {
      handleError(err);
    } finally {
      setRenaming(false);
    }
  };

  const deleteBoard = async () => {
    setDeleting(true);
    try {
      await apiClient<{ id: string }>(`/api/boards/${boardId}`, token, { method: "DELETE" });
      removeBoard(boardId);
      router.replace("/");
    } catch (err) {
      handleError(err);
      setDeleting(false);
    }
  };

  if (status !== "authenticated") {
    return <p className="p-8 text-center text-slate-500">Loading…</p>;
  }

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-screen-2xl">
        {board === null ? (
          <p className="text-slate-500">Loading board…</p>
        ) : (
          <>
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="break-words text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">{board.name}</h1>
                  <BaseBadge tone={isAdmin ? "success" : "neutral"}>{board.role}</BaseBadge>
                </div>
                <p className="mt-1 text-sm text-slate-500">Monitor all of your tasks here.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="mr-1 flex -space-x-2" aria-label="Board members">
                  {members.slice(0, 5).map((m) => (
                    <Avatar key={m.user_id} name={m.name} />
                  ))}
                  {members.length > 5 && (
                    <BaseBadge className="ml-1 self-center">+{members.length - 5}</BaseBadge>
                  )}
                </div>
                {isAdmin && (
                  <>
                    <BaseButton variant="secondary" onClick={() => setShowMembers(true)}>
                      <UserPlus className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      Invite
                    </BaseButton>
                    <BaseButton variant="secondary" onClick={openRename}>
                      <Pencil className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      Rename
                    </BaseButton>
                    <BaseButton variant="destructive" onClick={() => setConfirmDelete(true)}>
                      <Trash2 className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      Delete Board
                    </BaseButton>
                  </>
                )}
              </div>
            </div>

            <div className="mb-5 flex flex-col gap-2 border-b border-slate-200/70 md:flex-row md:items-center md:justify-between">
              <div role="tablist" aria-label="Board view" className="flex">
                {(["kanban", "list"] as const).map((v) => (
                  <BaseButton
                    key={v}
                    role="tab"
                    variant="ghost"
                    aria-selected={view === v}
                    onClick={() => setView(v)}
                    className={`-mb-px rounded-none! border-b-2 hover:bg-transparent! ${
                      view === v
                        ? "border-slate-900 text-slate-900!"
                        : "border-transparent text-slate-500 hover:text-slate-900!"
                    }`}
                  >
                    {v === "kanban" ? <Kanban className="h-4 w-4 shrink-0" strokeWidth={1.75} /> : <List className="h-4 w-4 shrink-0" strokeWidth={1.75} />}
                    {v === "kanban" ? "Kanban View" : "List View"}
                  </BaseButton>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 pb-3 md:pb-2">
                <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" strokeWidth={1.75} />
                <input
                  type="search"
                  aria-label="Search cards"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by title or description"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                </div>
                {isAdmin && (
                  <>
                    <BaseButton variant="secondary" onClick={() => setShowAddColumn(true)}>
                      <Plus className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      Add Column
                    </BaseButton>
                    <BaseButton
                      variant="primary"
                      disabled={columns.length === 0}
                      onClick={() => setAddTo(columns[0]?.id ?? null)}
                    >
                      <Plus className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      Create Task
                    </BaseButton>
                  </>
                )}
              </div>
            </div>

            {isAdmin && showAnalytics && <BoardAnalyticsPanel boardId={boardId} />}
            {noMatches && <p className="mb-4 text-sm text-slate-500">No cards match your search.</p>}

            <KanbanBoard
              columns={columns}
              setColumns={setColumns}
              isAdmin={isAdmin}
              matchIds={matchIds}
              onOpenCard={openCard}
              view={view}
              addTo={addTo}
              setAddTo={setAddTo}
            />
          </>
        )}
      </div>

      {selectedCardId && (
        <CardDetailModal
          key={selectedCardId}
          cardId={selectedCardId}
          members={members}
          isAdmin={isAdmin}
          onClose={closeCard}
          onUpdated={onCardUpdated}
          onDeleted={onCardDeleted}
        />
      )}

      {isAdmin && (
        <>
      <BaseModal
        isOpen={showAddColumn}
        title="Add column"
        onClose={closeAddColumn}
        footer={
          <>
            <BaseButton variant="secondary" onClick={closeAddColumn}>
              Cancel
            </BaseButton>
            <BaseButton type="submit" form="add-column-form" loading={addingColumn} disabled={!columnName.trim()}>
              Add
            </BaseButton>
          </>
        }
      >
        <form id="add-column-form" onSubmit={addColumn}>
          <label className="block text-sm font-medium text-slate-700">
            Column name
            <input
              required
              maxLength={120}
              autoFocus
              value={columnName}
              onChange={(e) => setColumnName(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
            />
          </label>
        </form>
      </BaseModal>

          <BoardMembersModal
            boardId={boardId}
            isOpen={showMembers}
            members={members}
            onChange={setMembers}
            onClose={() => setShowMembers(false)}
          />
          <BaseModal
            isOpen={showRename}
            title="Rename board"
            onClose={() => setShowRename(false)}
            footer={
              <>
                <BaseButton variant="secondary" onClick={() => setShowRename(false)}>
                  Cancel
                </BaseButton>
                <BaseButton type="submit" form="rename-board-form" loading={renaming} disabled={!renameValue.trim()}>
                  Save
                </BaseButton>
              </>
            }
          >
            <form id="rename-board-form" onSubmit={renameBoard}>
              <label className="block text-sm font-medium text-slate-700">
                Board name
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
            isOpen={confirmDelete}
            title="Delete board?"
            onClose={() => setConfirmDelete(false)}
            footer={
              <>
                <BaseButton variant="secondary" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </BaseButton>
                <BaseButton variant="destructive" loading={deleting} onClick={deleteBoard}>
                  Delete Board
                </BaseButton>
              </>
            }
          >
            <p className="text-sm text-slate-700">
              “{board?.name}” and all of its columns and cards will be removed.
            </p>
          </BaseModal>
        </>
      )}
    </AppShell>
  );
}

export default function BoardPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading board...</div>}>
      <BoardPageContent />
    </Suspense>
  );
}
