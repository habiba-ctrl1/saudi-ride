import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { getTodo } from "@/lib/ops/todo";

export const dynamic = "force-dynamic";

// GET /api/admin/todo — reminders for the CRM popup (read-only).
export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    return NextResponse.json(await getTodo());
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Could not load reminders" }, { status: 500 });
  }
}
