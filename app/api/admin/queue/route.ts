import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { getQueue } from "@/lib/ops/queue";
import { listAssignable } from "@/lib/ops/drivers";

export const dynamic = "force-dynamic";

// GET /api/admin/queue — everything waiting for the owner (Today page + popup). ?drivers=1 returns the driver list instead.
export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    if (new URL(request.url).searchParams.get("drivers") === "1") return NextResponse.json({ drivers: await listAssignable() });
    return NextResponse.json(await getQueue({ sync: true }));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Could not load the list" }, { status: 500 });
  }
}
