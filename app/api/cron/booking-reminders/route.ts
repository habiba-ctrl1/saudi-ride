import { NextResponse } from "next/server";
import { sendDailyBrief } from "@/lib/ops/daily-brief";

export const dynamic = "force-dynamic";

// GET /api/cron/booking-reminders — called daily 08:00 Riyadh by .github/workflows/booking-reminders-cron.yml.
// Sends ONE owner email ("Daily brief"): confirmed rides 3d/1d/today, rides to close, priced-not-confirmed
// quotes to chase, and enquiries with no price on record. (Replaces the separate reminder / follow-up / to-do emails.)
// Safe to re-run: confirmed-ride reminders dedupe via booking_events.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const brief = await sendDailyBrief().catch((e) => ({ sent: false, error: e instanceof Error ? e.message : "daily brief failed" }));
  return NextResponse.json({ success: !brief.error, ...brief }, { status: brief.error ? 500 : 200 });
}
