import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { markLeadSimple, markPriceSent, SIMPLE_ACTIONS, type SimpleAction } from "@/lib/ops/upcoming";
import type { PriceOption } from "@/lib/ops/upcoming-message";

// POST /api/admin/upcoming/:id — actions from the Upcoming Leads board. Nothing here contacts the customer:
// the owner sends the WhatsApp message herself; this only records what was sent.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Invalid lead" }, { status: 400 });
  const b = (await request.json().catch(() => null)) as { action?: string; options?: PriceOption[]; currency?: string; lang?: string } | null;
  if (!b?.action) return NextResponse.json({ error: "Missing action" }, { status: 400 });
  try {
    if (b.action === "price_sent") await markPriceSent(id, { options: b.options ?? [], currency: b.currency ?? "SAR", lang: b.lang ?? "en" }, auth.email);
    else if ((SIMPLE_ACTIONS as readonly string[]).includes(b.action)) await markLeadSimple(id, b.action as SimpleAction, auth.email);
    else return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 400 });
  }
}
