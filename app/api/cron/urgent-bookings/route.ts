import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sendUrgentBookingAlert, recordNotificationFailure, sendEmail } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "infotaxisaudiarabia@gmail.com";
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://taxisaudiarabia.com").replace(/\/$/, "");
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

// Stage 1 (2026-11-22): most enquiries now arrive as Lead Inbox rows, not Prisma bookings. Unanswered
// leads (status still 'new') whose trip is today or tomorrow (KSA) get ONE digest email, re-sent at most
// every 3h per lead. /book bookings are excluded here — the booking loop above already covers them.
async function alertUrgentLeads(): Promise<{ leads: string[]; email: boolean | null }> {
  const rows = await prisma.$queryRawUnsafe<{ id: string; reference: string; customer_name: string | null; customer_phone: string | null; pickup: string | null; dropoff: string | null; trip_date: string; trip_time: string | null; source: string }[]>(
    `SELECT id::text, reference, customer_name, customer_phone, pickup, dropoff, trip_date::text, trip_time, source
       FROM lead_inbox
      WHERE status = 'new' AND source <> 'website_booking'
        AND trip_date BETWEEN (now() AT TIME ZONE 'Asia/Riyadh')::date AND (now() AT TIME ZONE 'Asia/Riyadh')::date + 1
        AND received_at > now() - interval '14 days'
        AND (last_urgent_alert_at IS NULL OR last_urgent_alert_at < now() - interval '3 hours')
      ORDER BY trip_date, trip_time NULLS LAST LIMIT 50`);
  if (!rows.length) return { leads: [], email: null };
  const items = rows.map((r) => `<li style="margin:0 0 10px"><a href="${SITE}/admin/leads/${r.id}"><strong>${esc(r.reference)}</strong></a> — ${esc(r.customer_name ?? "No name")} ${r.customer_phone ? `(${esc(r.customer_phone)})` : ""}<br>${esc(r.pickup ?? "?")} → ${esc(r.dropoff ?? "?")} · <strong>${esc(r.trip_date)} ${esc(r.trip_time ?? "")}</strong></li>`).join("");
  const html = `<div style="font-family:sans-serif;max-width:600px;padding:20px;border:3px solid #c0392b;border-radius:12px">
    <h2 style="color:#c0392b;margin-top:0">${rows.length} unanswered enquir${rows.length === 1 ? "y" : "ies"} for today/tomorrow</h2>
    <p>These leads are still <strong>New</strong> in the Lead Inbox and the trip date is today or tomorrow (KSA).</p>
    <ul style="padding-left:18px">${items}</ul>
    <p><a href="${SITE}/admin/leads?status=new">Open Lead Inbox</a></p></div>`;
  const id = await sendEmail(ADMIN_EMAIL, `URGENT: ${rows.length} unanswered enquir${rows.length === 1 ? "y" : "ies"} — trip today/tomorrow`, html, {
    failureContext: { channel: "urgent_lead_digest", bookingRef: rows.map((r) => r.reference).join(",").slice(0, 200) },
  });
  if (id) await prisma.$executeRawUnsafe(`UPDATE lead_inbox SET last_urgent_alert_at = now() WHERE id = ANY($1::uuid[])`, rows.map((r) => r.id));
  return { leads: rows.map((r) => r.reference), email: !!id };
}

export const dynamic = "force-dynamic";

// GET /api/cron/urgent-bookings — called every 3h by .github/workflows/urgent-bookings-cron.yml (Hostinger has
// no native cron; the old Vercel cron stopped when the site moved, restored 2026-11-22).
// Re-alerts the admin (email + WhatsApp) for any booking that's still
// PENDING with no price set, within 24h of pickup or already overdue, and
// hasn't been re-alerted in the last 3 hours — a second, louder notice for
// exactly the "first email got buried" failure mode this was built to catch.
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const cooldownCutoff = new Date(now.getTime() - 3 * 60 * 60 * 1000);

  const urgent = await db.booking.findMany({
    where: {
      status: "PENDING",
      totalPrice: 0,
      isTest: false,
      pickupDateTime: { lt: in24h },
      OR: [{ lastUrgentAlertAt: null }, { lastUrgentAlertAt: { lt: cooldownCutoff } }],
    },
    include: { vehicle: true },
  });

  const results: Array<{ bookingRef: string; email: boolean }> = [];

  for (const booking of urgent) {
    const hoursUntilPickup = (booking.pickupDateTime.getTime() - now.getTime()) / (1000 * 60 * 60);
    try {
      const r = await sendUrgentBookingAlert({
        bookingRef: booking.bookingRef,
        customerName: booking.customerName,
        customerPhone: booking.customerPhone,
        customerEmail: booking.customerEmail ?? "",
        pickupLocation: booking.pickupLocation,
        dropoffLocation: booking.dropoffLocation,
        pickupDateTime: booking.pickupDateTime,
        totalPrice: booking.totalPrice,
        passengers: booking.passengers,
        vehicle: booking.vehicle ? { name: booking.vehicle.name } : null,
        hoursUntilPickup,
      });
      results.push({ bookingRef: booking.bookingRef, email: !!r.email });
      if (!r.email) {
        await recordNotificationFailure({ channel: "urgent_admin_email", bookingRef: booking.bookingRef, error: "sendEmail returned null" });
      }
      await db.booking.update({ where: { id: booking.id }, data: { lastUrgentAlertAt: now } });
    } catch (err) {
      await recordNotificationFailure({ channel: "urgent_admin_email", bookingRef: booking.bookingRef, error: String(err) });
    }
  }

  let leadDigest: { leads: string[]; email: boolean | null; error?: string };
  try {
    leadDigest = await alertUrgentLeads();
  } catch (err) {
    leadDigest = { leads: [], email: false, error: String(err) };
    await recordNotificationFailure({ channel: "urgent_lead_digest", error: String(err) });
  }

  return NextResponse.json({ success: true, checked: urgent.length, alerted: results, leadDigest });
}
