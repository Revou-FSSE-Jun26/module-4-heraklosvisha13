"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { BaseBadge } from "@/components/shared/BaseBadge";
import { BaseButton } from "@/components/shared/BaseButton";
import { useAuth } from "@/context/AuthContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { formatDate } from "@/lib/columnThemes";
import { ArrowUpRight, FolderKanban, Plus } from "lucide-react";

export default function DashboardPage() {
  const router = useRouter();
  const { status } = useAuth();
  const { boards, openCreateBoard } = useWorkspace();

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
  }, [status, router]);

  if (status !== "authenticated") {
    return <p className="p-8 text-center text-slate-500">Loading…</p>;
  }

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-6xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">Your boards</h1>
            <p className="text-sm text-slate-500">Pick a project to see its tasks.</p>
          </div>
          <BaseButton onClick={openCreateBoard}>
            <Plus className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            Create Board
          </BaseButton>
        </div>

        {boards === null ? (
          <p className="text-slate-500">Loading boards…</p>
        ) : boards.length === 0 ? (
          <p className="text-slate-500">You have no boards yet. Create your first one.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {boards.map((b) => (
              <li key={b.id}>
                <Link
                  href={`/boards/${b.id}`}
                  className="block rounded-xl border border-slate-200/80 bg-white p-4 transition-all duration-200 hover:border-slate-300 hover:shadow-sm sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <FolderKanban className="h-5 w-5 shrink-0 text-slate-400" strokeWidth={1.75} />
                      <h2 className="truncate text-lg font-medium text-slate-900">{b.name}</h2>
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-sm text-slate-500">
                    <BaseBadge tone={b.role === "admin" ? "success" : "neutral"}>{b.role}</BaseBadge>
                    <span>{formatDate(b.created_at)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
