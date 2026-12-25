import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { completeRide, moveCard, sendReceiptFor, type DeskAction } from "@/lib/ops/desk";

export const runtime = "nodejs";

// POST /api/admin/desk/[id] { action: confirm | cancel | lost | reopen | complete | receipt }
// confirm / cancel / lost / reopen change the status only — no email.
// complete records the payment, marks completed and (if asked) emails the receipt + Trustpilot invite.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id } = await params;
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    if (b.action === "complete") {
      const r = await completeRide(id, { amount: Number(b.amount), method: String(b.method ?? "Cash"), sendReceipt: b.sendReceipt !== false }, auth.email);
      return NextResponse.json({ success: true, ...r });
    }
    if (b.action === "receipt") {
      const r = await sendReceiptFor(id, { amount: Number(b.amount), method: String(b.method ?? "Cash") }, auth.email);
      return NextResponse.json({ success: true, ...r });
    }
    if (!["confirm", "cancel", "lost", "reopen"].includes(String(b.action))) return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    await moveCard(id, b.action as DeskAction, auth.email, typeof b.reason === "string" ? b.reason : null);
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Action failed" }, { status: 400 });
  }
}
