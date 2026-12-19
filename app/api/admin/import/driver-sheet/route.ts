import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { addMainDriver, applyImport, parseSheet, planImport, type ApplyItem, type SheetRow } from "@/lib/ops/sheet-import";

export const dynamic = "force-dynamic";

type Body =
  | { action: "preview"; text: string; partnerId?: string | null }
  | { action: "apply"; partnerId: string; items: ApplyItem[] }
  | { action: "add_driver"; name: string; phone?: string | null };

// POST /api/admin/import/driver-sheet
//   preview  → parse pasted sheet rows + match against the CRM. Read-only.
//   apply    → write only the rows the admin ticked (driver, driver cost, client paid, completed). Never emails anyone.
//   add_driver → create the driver (main, 0% share = owner keeps the margin) if he is not in the list yet.
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const b = (await request.json().catch(() => null)) as Body | null;
  if (!b || !("action" in b)) return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  try {
    if (b.action === "preview") {
      if (typeof b.text !== "string" || !b.text.trim()) return NextResponse.json({ error: "Paste the sheet rows first" }, { status: 400 });
      if (b.text.length > 200_000) return NextResponse.json({ error: "Too much text — paste one tab at a time" }, { status: 400 });
      const rows = parseSheet(b.text);
      if (!rows.length) return NextResponse.json({ error: "No ride rows found. Copy the rows from the sheet (with the header row) and paste again." }, { status: 400 });
      return NextResponse.json({ plans: await planImport(rows, b.partnerId ?? null) });
    }
    if (b.action === "apply") {
      if (!b.partnerId) return NextResponse.json({ error: "Choose the driver first" }, { status: 400 });
      if (!Array.isArray(b.items) || !b.items.length) return NextResponse.json({ error: "Tick at least one row" }, { status: 400 });
      if (b.items.length > 300) return NextResponse.json({ error: "Too many rows at once" }, { status: 400 });
      const items = b.items.filter((i): i is ApplyItem => !!i && (i.action === "update" || i.action === "create") && !!(i.row as SheetRow | undefined)?.phoneKey);
      return NextResponse.json({ results: await applyImport(b.partnerId, items, auth.email) });
    }
    if (b.action === "add_driver") {
      return NextResponse.json({ id: await addMainDriver(b.name ?? "", b.phone ?? null) });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
