import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { syncGmail } from "@/lib/ops/gmail-intake";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/admin/gmail { force? } — look for new customer emails (read-only on the mailbox). The open CRM calls it every few minutes.
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const b = (await request.json().catch(() => ({}))) as { force?: boolean };
  return NextResponse.json(await syncGmail(b.force === true));
}
