/** Postgres "2026-12-25 10:00:00+00" -> "25 Dec, 13:00" (Riyadh). */
export function stampKsa(s: string | null | undefined): string {
  if (!s) return "";
  const d = new Date(s.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00"));
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("en-GB", { timeZone: "Asia/Riyadh", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
