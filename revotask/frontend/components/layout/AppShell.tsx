"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

/**
 * Responsive shell. From `lg` up the sidebar is fixed; below `lg` it is a slide-over
 * drawer that closes by itself when the route changes.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // Remember the path the drawer was opened on: it is "open" only while the path is unchanged.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const drawerOpen = openedOn === pathname;
  const close = () => setOpenedOn(null);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#FAFAFA] text-slate-900 antialiased">
      {drawerOpen && (
        <div className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-xs lg:hidden" aria-hidden="true" onClick={close} />
      )}
      <aside
        aria-label="Sidebar"
        className={`fixed inset-y-0 left-0 z-40 w-72 max-w-xs border-r border-slate-200/70 bg-white shadow-xl transition-transform duration-200 lg:static lg:w-64 lg:max-w-none lg:translate-x-0 lg:bg-white/80 lg:shadow-none lg:backdrop-blur-md ${
          drawerOpen ? "translate-x-0" : "max-lg:invisible max-lg:-translate-x-full"
        }`}
      >
        <Sidebar onNavigate={close} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onMenu={() => setOpenedOn(pathname)} />
        <main className="min-w-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
