"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { BaseBadge } from "@/components/shared/BaseBadge";
import { BaseButton } from "@/components/shared/BaseButton";
import { useAuth } from "@/context/AuthContext";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import type { TaskItem, TaskList } from "@/types";
import { Calendar, Columns3, FolderKanban } from "lucide-react";

export default function MyTasksPage() {
  const router = useRouter();
  const { status, token } = useAuth();
  const handleError = useErrorHandler();
  const [tasks, setTasks] = useState<TaskList | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
  }, [status, router]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    apiClient<TaskList>("/api/cards?assignee=me", token)
      .then((res) => {
        if (active) setTasks(res);
      })
      .catch((err) => {
        if (active) handleError(err);
      });
    return () => {
      active = false;
    };
  }, [token, handleError]);

  const groups = useMemo(() => {
    const map = new Map<string, { boardId: string; name: string; items: TaskItem[] }>();
    for (const t of tasks?.items ?? []) {
      const g = map.get(t.board_id) ?? { boardId: t.board_id, name: t.board_name, items: [] };
      g.items.push(t);
      map.set(t.board_id, g);
    }
    return Array.from(map.values());
  }, [tasks]);

  if (status !== "authenticated") {
    return <p className="p-8 text-center text-slate-500">Loading…</p>;
  }

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-6xl">
        <h1 className="mb-6 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">My tasks</h1>
        {tasks === null ? (
          <p className="text-slate-500">Loading tasks…</p>
        ) : (
          <>
            <div className="mb-6 flex flex-wrap gap-2" aria-label="Progress summary">
              <BaseBadge>Total: {tasks.total}</BaseBadge>
              <BaseBadge tone="success">Completed: {tasks.completed}</BaseBadge>
              <BaseBadge tone="warning">Open: {tasks.open}</BaseBadge>
            </div>
            {groups.length === 0 ? (
              <p className="text-slate-500">No cards are assigned to you.</p>
            ) : (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {groups.map((g) => (
                  <section key={g.boardId} aria-label={g.name}>
                    <h2 className="mb-2 flex items-center gap-2 text-lg font-medium text-slate-900">
                      <FolderKanban className="h-5 w-5 shrink-0 text-slate-400" strokeWidth={1.75} />
                      {g.name}
                    </h2>
                    <ul className="space-y-2">
                      {g.items.map((t) => (
                        <li
                          key={t.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white p-3.5 transition-all duration-200 hover:border-slate-300 hover:shadow-sm"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900">{t.title}</p>
                            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                              <span className="flex items-center gap-1.5">
                                <Columns3 className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                                {t.column_name}
                              </span>
                              {t.due_date && (
                                <span className="flex items-center gap-1.5">
                                  <Calendar className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                                  Due {new Date(t.due_date).toLocaleDateString()}
                                </span>
                              )}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <BaseBadge tone={t.completed_at ? "success" : "warning"}>
                              {t.completed_at ? "Done" : "Open"}
                            </BaseBadge>
                            <BaseButton
                              variant="secondary"
                              onClick={() => router.push(`/boards/${t.board_id}`)}
                            >
                              Open board
                            </BaseButton>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
