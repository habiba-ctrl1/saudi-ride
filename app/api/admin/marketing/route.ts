import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { setOptOut } from "@/lib/ops/upcoming";

// POST /api/admin/marketing — { contact_key, opt_out: boolean } removes/restores a contact from marketing exports.
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const b = (await request.json().catch(() => null)) as { contact_key?: string; opt_out?: boolean } | null;
  if (!b?.contact_key) return NextResponse.json({ error: "Missing contact" }, { status: 400 });
  try {
    await setOptOut(b.contact_key, b.opt_out !== false, `by ${auth.email}`);
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 400 });
  }
}
