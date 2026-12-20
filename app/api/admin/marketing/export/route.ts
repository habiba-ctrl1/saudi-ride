import { requireAdmin } from "@/lib/auth/requireAdmin";
import { listMarketing } from "@/lib/ops/upcoming";

// GET /api/admin/marketing/export?type=&has=&q= — CSV of the marketing list (opted-out contacts are never exported).
export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return new Response(auth.error, { status: auth.status });
  const sp = new URL(request.url).searchParams;
  const type = sp.get("type");
  const has = sp.get("has");
  const { rows } = await listMarketing({
    q: sp.get("q") ?? undefined, all: true,
    type: type === "customer" || type === "lead" ? type : "",
    has: has === "email" || has === "phone" ? has : "",
  });
  const cell = (v: unknown) => {
    const s = v == null ? "" : String(v);
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s; // no spreadsheet formula injection
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const head = ["name", "first_name", "phone", "email", "language", "type", "last_trip_date", "last_route", "enquiries", "first_seen"];
  const lines = rows.map((r) => [r.name, (r.name ?? "").trim().split(/\s+/)[0], r.phone, r.email, r.language, r.is_customer ? "customer" : "enquiry", r.last_trip, r.last_route, r.enquiries, r.first_seen].map(cell).join(","));
  const csv = "\uFEFF" + [head.join(","), ...lines].join("\n");
  const date = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="tsa-marketing-list-${date}.csv"`, "Cache-Control": "no-store" },
  });
}
