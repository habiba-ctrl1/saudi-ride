// One list of everything that is waiting for the owner, in the order it should be done.
// Read-only. Leads come from the Upcoming board, everything else from quotations. Times are Riyadh time.
import { prisma } from "@/lib/prisma";
import { getMissed, getUpcoming, ksaToday, type UpcomingLead } from "@/lib/ops/upcoming";
import { ACTIVE_DAYS } from "@/lib/ops/active-window";
import { nextStep } from "@/lib/ops/lead-heat";
import { guessLang } from "@/lib/ops/upcoming-message";
import { isHotLead, type QueueItem, type QueueKind, type WorkQueue } from "@/lib/ops/queue-shared";

export * from "@/lib/ops/queue-shared";

type QRow = {
  kind: QueueKind; id: string; ref: string; name: string; phone: string | null; email: string | null; pickup: string; dropoff: string;
  trip_date: string; trip_time: string | null; days_left: number; price: number | null; currency: string; paid: number | null;
  sent_at: string | null; sent_via: string | null;
};

const DAY = 24 * 3600 * 1000;
/** A lead the owner contacted comes back into the queue after this long if it still has no price. */
const CONTACTED_REST_MS = 20 * 3600 * 1000;

async function rideRows(today: string): Promise<QRow[]> {
  // Each ride has at most one next step, so the CASE order is the priority order.
  return prisma.$queryRawUnsafe<QRow[]>(
    `WITH x AS (
       SELECT q.*, (now() AT TIME ZONE 'Asia/Riyadh') AS ksa,
              GREATEST(q.trip_date, q.return_date) AS end_date
         FROM quotations q
        WHERE NOT COALESCE(q.is_test,false) AND q.status::text IN ('new','quoted','confirmed','assigned','completed')
          AND q.trip_date >= $1::date - 60
     ), k AS (
       SELECT x.*, CASE
         WHEN status::text IN ('confirmed','assigned') AND end_date >= $1::date - ${ACTIVE_DAYS} AND (end_date < $1::date
              OR (end_date = $1::date AND ksa > end_date + COALESCE(trip_time, time '16:00') + interval '2 hours')) THEN 'ride_done'
         WHEN status::text = 'completed' AND receipt_sent_at IS NULL AND trip_date >= $1::date - ${ACTIVE_DAYS} AND COALESCE(actual_amount_paid, 1) > 0 THEN 'receipt'
         WHEN status::text IN ('new','quoted','confirmed','assigned') AND quoted_price IS NOT NULL AND sent_at IS NULL AND trip_date >= $1::date THEN 'pdf'
         WHEN status::text IN ('confirmed','assigned') AND partner_id IS NULL AND driver_name IS NULL AND assigned_driver_id IS NULL
              AND trip_date BETWEEN $1::date AND $1::date + 3 THEN 'driver'
         WHEN status::text IN ('new','quoted') AND quote_stage IN ('sent','follow_up') AND trip_date >= $1::date
              AND COALESCE(followup_at, sent_at) < now() - interval '2 days' THEN 'followup'
       END AS kind FROM x)
     SELECT kind, id::text, quote_reference ref, customer_name name, customer_phone phone, customer_email email, pickup_location pickup, drop_location dropoff,
            trip_date::text, to_char(trip_time,'HH24:MI') trip_time, (trip_date - $1::date)::int days_left, quoted_price::float price, COALESCE(currency,'SAR') currency,
            actual_amount_paid::float paid, sent_at::text, sent_via::text
       FROM k WHERE kind IS NOT NULL ORDER BY trip_date, trip_time NULLS LAST LIMIT 200`, today);
}

function leadItem(l: UpcomingLead, kind: "price" | "reply" | "followup", note: string | null, urgent: boolean): QueueItem {
  return {
    key: `${kind}:${l.id}`, kind, id: l.id, ref: l.reference, name: l.customer_name || "No name", phone: l.customer_phone, email: l.customer_email,
    lang: guessLang(l.language, l.customer_name), pickup: l.pickup, dropoff: l.dropoff, trip_date: l.trip_date, trip_time: l.trip_time?.slice(0, 5) ?? null,
    days_left: l.days_left, price: l.m_quote_price, currency: l.m_quote_currency ?? "SAR", paid: null, sent_at: l.sent_at, sent_via: null, note, urgent, hot: isHotLead(l), is_lead: true,
  };
}

const ORDER: Record<QueueKind, number> = { ride_done: 2, receipt: 3, reply: 1, price: 1, pdf: 4, driver: 2, followup: 5 };

/** Sorting: urgent first, then by kind, then by trip date. Exported for tests. */
export function sortQueue(items: QueueItem[]): QueueItem[] {
  return [...items].sort((a, b) =>
    Number(b.urgent) - Number(a.urgent) || ORDER[a.kind] - ORDER[b.kind] || (a.trip_date ?? "9999").localeCompare(b.trip_date ?? "9999") || (a.trip_time ?? "99").localeCompare(b.trip_time ?? "99"));
}

export async function getQueue(opts: { sync?: boolean } = {}): Promise<WorkQueue> {
  const today = ksaToday();
  // One after another on purpose: the database pool is small.
  const up = await getUpcoming({ sync: opts.sync === true });
  const rides = await rideRows(today);
  const missed = await getMissed();

  const items: QueueItem[] = [];
  const now = Date.now();
  let hotLeads = 0;
  for (const l of up.rows) {
    if (l.kind !== "lead") continue;
    if (isHotLead(l)) hotLeads++;
    if (l.email_in) {
      let subject = "";
      try { subject = (JSON.parse(l.email_in) as { subject?: string }).subject ?? ""; } catch { /* old format */ }
      items.push(leadItem(l, "reply", subject ? `New email: ${subject}` : "New email from this customer", true));
      continue;
    }
    const next = nextStep(l, today, now);
    if (next.step === "follow" && !l.m_quote_ref && !l.quote_reference && l.days_left != null && l.days_left <= 14) {
      items.push(leadItem(l, "followup", [l.price_line, next.text].filter(Boolean).join(" · "), l.days_left <= 1));
      continue;
    }
    if (next.step !== "price") continue;
    const fresh = now - new Date(l.received_at).getTime() < 2 * DAY;
    if (!isHotLead(l) && !fresh) continue;
    if (!l.hot && l.contacted_at && now - new Date(l.contacted_at).getTime() < CONTACTED_REST_MS) continue;
    items.push(leadItem(l, "price", l.missing.filter((m) => m !== "name").length ? `Missing: ${l.missing.filter((m) => m !== "name").join(", ")}` : null, !!l.hot || (l.days_left != null && l.days_left <= 1)));
  }
  for (const r of rides) {
    items.push({
      key: `${r.kind}:${r.id}`, kind: r.kind, id: r.id, ref: r.ref, name: r.name, phone: r.phone, email: r.email, lang: guessLang(null, r.name),
      pickup: r.pickup, dropoff: r.dropoff, trip_date: r.trip_date, trip_time: r.trip_time, days_left: r.days_left, price: r.price, currency: r.currency,
      paid: r.paid, sent_at: r.sent_at, sent_via: r.sent_via, note: null, hot: false, is_lead: false,
      urgent: r.kind === "ride_done" || (r.kind === "driver" && r.days_left <= 1) || (r.kind === "pdf" && r.days_left <= 1),
    });
  }
  return { today, items: sortQueue(items), missed: missed.length, hotLeads, syncError: up.syncError };
}
