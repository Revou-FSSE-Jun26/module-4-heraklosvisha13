"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { notify } from "@/lib/toast";
import { AppShell } from "@/components/layout/AppShell";
import { BaseButton } from "@/components/shared/BaseButton";
import { useAuth } from "@/context/AuthContext";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import type { User } from "@/types";
import { Mail, User as UserIcon } from "lucide-react";

export default function ProfilePage() {
  const router = useRouter();
  const { status, token, user, setUser } = useAuth();
  const handleError = useErrorHandler();
  // null means "untouched": the field shows the current user's value.
  const [name, setName] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
  }, [status, router]);

  if (status !== "authenticated" || !user) {
    return <p className="p-8 text-center text-slate-500">Loading…</p>;
  }

  const nameValue = name ?? user.name;
  const emailValue = email ?? user.email;
  const dirty = nameValue !== user.name || emailValue !== user.email;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await apiClient<User>("/api/users/me", token, {
        method: "PATCH",
        body: JSON.stringify({ name: nameValue.trim(), email: emailValue.trim() }),
      });
      setUser(updated);
      setName(null);
      setEmail(null);
      notify.success("Profile updated");
    } catch (err) {
      handleError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-6xl">
        <form onSubmit={onSubmit} className="w-full max-w-lg space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            <UserIcon className="h-5 w-5 shrink-0 text-slate-400" strokeWidth={1.75} />
            Profile
          </h1>
          <label className="block text-sm font-medium text-slate-700">
            <span className="flex items-center gap-1.5">
              <UserIcon className="h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} />
              Name
            </span>
            <input
              required
              maxLength={120}
              value={nameValue}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            <span className="flex items-center gap-1.5">
              <Mail className="h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} />
              Email
            </span>
            <input
              type="email"
              required
              value={emailValue}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
            />
          </label>
          <BaseButton type="submit" loading={saving} disabled={!dirty} className="w-full">
            Save changes
          </BaseButton>
        </form>
      </div>
    </AppShell>
  );
}
