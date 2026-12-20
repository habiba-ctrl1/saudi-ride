import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { addMainDriver, applyImport, driverBalance, saveYesProfit, parseReceived, parseSheet, planImport, saveReceived, type ApplyItem, type ReceivedRow, type SheetRow } from "@/lib/ops/sheet-import";

export const dynamic = "force-dynamic";

type Body =
  | { action: "preview"; text?: string; tabs?: { name: string; text: string }[]; partnerId?: string | null }
  | { action: "apply"; partnerId: string; items: ApplyItem[]; receivedFromYes?: boolean }
  | { action: "add_driver"; name: string; phone?: string | null }
  | { action: "save_received"; partnerId: string; rows: ReceivedRow[]; rate?: number | null }
  | { action: "balance"; partnerId: string };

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
      const tabs = Array.isArray(b.tabs) && b.tabs.length
        ? b.tabs.filter((t) => t && typeof t.text === "string").slice(0, 20)
        : typeof b.text === "string" ? [{ name: "", text: b.text }] : [];
      const size = tabs.reduce((n, t) => n + t.text.length, 0);
      if (!size) return NextResponse.json({ error: "Paste the sheet rows or upload the file first" }, { status: 400 });
      if (size > 400_000) return NextResponse.json({ error: "File is too big — upload fewer tabs at once" }, { status: 400 });
      const rows: SheetRow[] = [];
      const received: ReceivedRow[] = [];
      let rate: number | null = null;
      tabs.forEach((t, i) => {
        const name = t.name ? String(t.name).slice(0, 60) : null;
        rows.push(...parseSheet(t.text, new Date(), name, i * 10000 + 1));
        received.push(...parseReceived(t.text, name));
        rate ??= Number((t.text.match(/SAR\s*@\s*(\d+(\.\d+)?)/i) ?? [])[1]) || null;
      });
      if (!rows.length && !received.length) return NextResponse.json({ error: "No ride rows found. The tab needs a header row with Date and Route." }, { status: 400 });
      const balance = b.partnerId ? await driverBalance(b.partnerId) : null;
      return NextResponse.json({ plans: rows.length ? await planImport(rows, b.partnerId ?? null) : [], received, rate, balance });
    }
    if (b.action === "apply") {
      if (!b.partnerId) return NextResponse.json({ error: "Choose the driver first" }, { status: 400 });
      if (!Array.isArray(b.items) || !b.items.length) return NextResponse.json({ error: "Tick at least one row" }, { status: 400 });
      if (b.items.length > 300) return NextResponse.json({ error: "Too many rows at once" }, { status: 400 });
      const items = b.items
        .filter((i): i is ApplyItem => !!i && (i.action === "update" || i.action === "create") && !!(i.row as SheetRow | undefined)?.phoneKey)
        .map((i) => ({ ...i, collectedBy: i.collectedBy === "owner" ? "owner" as const : i.collectedBy === "driver" ? "driver" as const : undefined }));
      const results = await applyImport(b.partnerId, items, auth.email);
      const yes = b.receivedFromYes ? await saveYesProfit(b.partnerId, items, results) : [];
      return NextResponse.json({ results, yes, balance: await driverBalance(b.partnerId) });
    }
    if (b.action === "save_received") {
      if (!b.partnerId) return NextResponse.json({ error: "Choose the driver first" }, { status: 400 });
      if (!Array.isArray(b.rows) || !b.rows.length || b.rows.length > 100) return NextResponse.json({ error: "Tick the payments to save" }, { status: 400 });
      const results = await saveReceived(b.partnerId, b.rows, typeof b.rate === "number" ? b.rate : null);
      return NextResponse.json({ results, balance: await driverBalance(b.partnerId) });
    }
    if (b.action === "balance") {
      if (!b.partnerId) return NextResponse.json({ error: "Choose the driver first" }, { status: 400 });
      return NextResponse.json({ balance: await driverBalance(b.partnerId) });
    }
    if (b.action === "add_driver") {
      return NextResponse.json({ id: await addMainDriver(b.name ?? "", b.phone ?? null) });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
