"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { Avatar } from "@/components/shared/Avatar";
import { BaseButton } from "@/components/shared/BaseButton";
import { useAuth } from "@/context/AuthContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { ChevronRight, Menu } from "lucide-react";

const PAGE_TITLES: Record<string, string> = {
  "/": "Home",
  "/my-tasks": "My Tasks",
  "/profile": "Settings",
};

export function TopBar({ onMenu }: { onMenu: () => void }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { activeBoard } = useWorkspace();
  const onBoard = pathname.startsWith("/boards/");

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-slate-200/70 bg-white/90 px-3 backdrop-blur-md sm:px-6 lg:px-8">
      <BaseButton variant="ghost" aria-label="Open menu" className="lg:hidden" onClick={onMenu}>
        <Menu className="h-5 w-5 shrink-0" strokeWidth={1.75} />
      </BaseButton>
      <nav aria-label="Breadcrumb" className="min-w-0 flex-1 truncate text-sm text-slate-500">
        {onBoard ? (
          <>
            <Link href="/" className="hover:text-slate-900">
              Projects
            </Link>
            <ChevronRight className="mx-1 inline h-4 w-4 align-text-bottom text-slate-400" strokeWidth={1.75} />
            <span className="font-medium text-slate-900">{activeBoard?.name ?? "…"}</span>
          </>
        ) : (
          <span className="font-medium text-slate-900">{PAGE_TITLES[pathname] ?? "RevoTask"}</span>
        )}
      </nav>
      <NotificationBell />
      {user && (
        <div className="flex min-w-0 items-center gap-2">
          <Avatar name={user.name} />
          <span className="hidden max-w-40 truncate text-sm text-slate-700 sm:inline">{user.name}</span>
        </div>
      )}
    </header>
  );
}
