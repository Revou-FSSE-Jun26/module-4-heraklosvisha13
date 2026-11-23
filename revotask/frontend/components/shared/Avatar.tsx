const PALETTE = [
  "bg-blue-100 text-blue-700",
  "bg-amber-100 text-amber-700",
  "bg-rose-100 text-rose-700",
  "bg-emerald-100 text-emerald-700",
];

export function initials(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}

function colorFor(seed: string): string {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

export interface AvatarProps {
  name: string | null | undefined;
  size?: "sm" | "md";
  className?: string;
}

/** Decorative initials avatar. The name is exposed through `title` only. */
export function Avatar({ name, size = "md", className = "" }: AvatarProps) {
  const dim = size === "sm" ? "size-6 text-[10px]" : "size-8 text-xs";
  return (
    <span
      title={name ?? undefined}
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-2 ring-white ${dim} ${colorFor(name ?? "?")} ${className}`}
    >
      {initials(name)}
    </span>
  );
}
