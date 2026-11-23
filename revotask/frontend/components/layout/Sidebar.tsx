"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BaseButton } from "@/components/shared/BaseButton";
import { useAuth } from "@/context/AuthContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { BarChart3, CheckSquare, FolderKanban, Home, Layers, LogOut, Plus, Settings, Users, X } from "lucide-react";

const ITEM = "flex h-10 w-full items-center gap-2 rounded-lg px-3 text-sm transition-colors duration-150";
const IDLE = "text-slate-600 hover:bg-slate-100 hover:text-slate-900";
const ACTIVE = "bg-slate-100 font-medium text-slate-900";
const NAV_BUTTON = "w-full justify-start px-3";

function SectionLabel({ children }: { children: string }) {
  return <p className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-slate-400">{children}</p>;
}

export function Sidebar({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuth();
  const { boards, openCreateBoard, activeBoard } = useWorkspace();
  const activeId = pathname.startsWith("/boards/") ? pathname.split("/")[2] : null;
  const isAdminOnBoard = activeBoard?.role === "admin" && activeBoard.id === activeId;

  const go = (href: string) => {
    onNavigate();
    router.push(href);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-4 py-4">
        <span
          aria-hidden="true"
          className="flex size-9 items-center justify-center rounded-lg bg-slate-900 text-white"
        >
          <Layers className="h-5 w-5 shrink-0" strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">RevoTask</p>
          <p className="truncate text-xs text-slate-500">Team Workspace</p>
        </div>
        <BaseButton variant="ghost" aria-label="Close menu" className="ml-auto lg:hidden" onClick={onNavigate}>
          <X className="h-4 w-4 shrink-0" strokeWidth={1.75} />
        </BaseButton>
      </div>

      <nav aria-label="Workspace" className="flex-1 overflow-y-auto px-2 pb-2">
        <SectionLabel>General</SectionLabel>
        <Link
          href="/"
          onClick={onNavigate}
          aria-current={pathname === "/" ? "page" : undefined}
          className={`${ITEM} ${pathname === "/" ? ACTIVE : IDLE}`}
        >
          <Home className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          Home
        </Link>
        <Link
          href="/my-tasks"
          onClick={onNavigate}
          aria-current={pathname === "/my-tasks" ? "page" : undefined}
          className={`${ITEM} ${pathname === "/my-tasks" ? ACTIVE : IDLE}`}
        >
          <CheckSquare className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          My Tasks
        </Link>
        {isAdminOnBoard && activeBoard && (
          <>
            <BaseButton
              variant="ghost"
              className={NAV_BUTTON}
              onClick={() => {
                onNavigate();
                activeBoard.onToggleAnalytics();
              }}
            >
              <BarChart3 className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              Analytics
            </BaseButton>
            <BaseButton
              variant="ghost"
              className={NAV_BUTTON}
              onClick={() => {
                onNavigate();
                activeBoard.onOpenMembers();
              }}
            >
              <Users className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              Team Settings
            </BaseButton>
          </>
        )}

        <div className="flex items-center justify-between pr-1">
          <SectionLabel>Projects</SectionLabel>
          <BaseButton
            variant="ghost"
            aria-label="Add project"
            className="px-2"
            onClick={() => {
              onNavigate();
              openCreateBoard();
            }}
          >
            <Plus className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          </BaseButton>
        </div>
        {boards === null ? (
          <p className="px-3 text-xs text-slate-400">Loading…</p>
        ) : boards.length === 0 ? (
          <p className="px-3 text-xs text-slate-400">No projects yet.</p>
        ) : (
          <ul className="space-y-0.5">
            {boards.map((b) => {
              const active = b.id === activeId;
              return (
                <li key={b.id}>
                  <BaseButton
                    variant="ghost"
                    aria-current={active ? "page" : undefined}
                    className={`${NAV_BUTTON} ${active ? "bg-slate-100! font-medium text-slate-900!" : ""}`}
                    onClick={() => go(`/boards/${b.id}`)}
                  >
                    <FolderKanban className={`h-4 w-4 shrink-0 ${active ? "text-indigo-500" : "text-slate-400"}`} strokeWidth={1.75} />
                    <span className="truncate">{b.name}</span>
                  </BaseButton>
                </li>
              );
            })}
          </ul>
        )}
      </nav>

      <div className="border-t border-slate-200/70 p-2">
        <SectionLabel>System</SectionLabel>
        <Link
          href="/profile"
          onClick={onNavigate}
          aria-current={pathname === "/profile" ? "page" : undefined}
          className={`${ITEM} ${pathname === "/profile" ? ACTIVE : IDLE}`}
        >
          <Settings className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          Settings
        </Link>
        <BaseButton variant="ghost" className={NAV_BUTTON} onClick={logout}>
          <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          Logout
        </BaseButton>
      </div>
    </div>
  );
}
