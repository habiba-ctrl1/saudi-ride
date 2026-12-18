import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// DISABLED 2026-12-18. The 3-hourly "URGENT" emails (unanswered Lead Inbox enquiries + overdue unpriced /book
// bookings) flooded the owner's inbox, including enquiries that had already been priced on WhatsApp.
// Replaced by: /api/cron/booking-reminders (one Daily brief) and /api/cron/pickup-checks (5h before confirmed rides).
// Kept as a stub so any old caller gets 200 instead of 404.
export async function GET() {
  return NextResponse.json({ success: true, disabled: true });
}
