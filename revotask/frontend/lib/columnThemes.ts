export interface ColumnTheme {
  /** Status dot shown next to the column name. */
  dot: string;
}

/** Subtle status dots cycled across columns by index. */
export const COLUMN_THEMES: ColumnTheme[] = [
  { dot: "bg-indigo-400" },
  { dot: "bg-amber-400" },
  { dot: "bg-rose-400" },
  { dot: "bg-emerald-400" },
];

export function columnTheme(index: number): ColumnTheme {
  return COLUMN_THEMES[((index % COLUMN_THEMES.length) + COLUMN_THEMES.length) % COLUMN_THEMES.length];
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}
