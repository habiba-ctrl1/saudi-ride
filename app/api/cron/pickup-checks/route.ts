import { NextResponse } from "next/server";
import { sendPickupChecks } from "@/lib/ops/reminders";
import { syncGmail } from "@/lib/ops/gmail-intake";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/cron/pickup-checks — hourly (.github/workflows/urgent-bookings-cron.yml). Emails the owner ONCE per confirmed
// ride, ~5h before pickup: driver assigned? contact shared? Never touches unconfirmed/priced-only quotes.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const r = await sendPickupChecks().catch((e) => ({ checked: 0, sent: [] as string[], error: e instanceof Error ? e.message : "pickup check failed" }));
  // Same hourly call also brings new customer emails into the Lead Inbox, so they are saved even when the CRM is closed.
  // A Gmail problem is reported in the response but never fails the pickup check.
  const g = await syncGmail().catch((e) => ({ ok: false, error: e instanceof Error ? e.message : "gmail check failed" }));
  return NextResponse.json({ success: !r.error, ...r, gmail: g }, { status: r.error ? 500 : 200 });
}
