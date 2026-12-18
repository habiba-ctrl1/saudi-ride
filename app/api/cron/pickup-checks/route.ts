import { NextResponse } from "next/server";
import { sendPickupChecks } from "@/lib/ops/reminders";

export const dynamic = "force-dynamic";

// GET /api/cron/pickup-checks — hourly (.github/workflows/urgent-bookings-cron.yml). Emails the owner ONCE per confirmed
// ride, ~5h before pickup: driver assigned? contact shared? Never touches unconfirmed/priced-only quotes.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const r = await sendPickupChecks().catch((e) => ({ checked: 0, sent: [] as string[], error: e instanceof Error ? e.message : "pickup check failed" }));
  return NextResponse.json({ success: !r.error, ...r }, { status: r.error ? 500 : 200 });
}
