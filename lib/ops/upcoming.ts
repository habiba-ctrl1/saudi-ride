// Upcoming Leads board (/admin/upcoming) + Marketing list (/admin/marketing).
// Source of truth stays lead_inbox (every website form, /book, contact form, WhatsApp paste and email lands there)
// plus quotations. Nothing is copied, moved or deleted: "upcoming" vs "past" is decided live from the trip date,
// in Riyadh time. A price sent from the board is recorded as a lead_activity row (kind 'price_sent', JSON detail),
// a readable line in prior_quote_text, status → quotation_sent, and a Follow-ups row so the existing
// "trip is close and not confirmed" reminder covers it.
import { prisma } from "@/lib/prisma";
import { logLeadActivity, syncWebsiteLeads } from "@/lib/ops/leads";
import { createFollowUp } from "@/lib/ops/followups";
import type { PriceOption } from "@/lib/ops/upcoming-message";

export const ksaToday = () => new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);
/** Contact key used everywhere on these pages: last 9 phone digits, else the lower-cased email. */
const PKEY = (col: string) => `NULLIF(right(regexp_replace(COALESCE(${col},''),'\\D','','g'),9),'')`;

export type Stage = "pending" | "sent" | "confirmed";

export type UpcomingLead = {
  id: string; reference: string; source: string; status: string; effective_status: string;
  customer_name: string | null; customer_phone: string | null; customer_email: string | null; language: string | null;
  pickup: string | null; dropoff: string | null; trip_date: string | null; trip_time: string | null; trip_type: string | null;
  passengers: number | null; luggage: string | null; vehicle: string | null; notes: string | null; raw_text: string | null;
  prior_quote_text: string | null; missing: string[]; received_at: string; days_left: number | null;
  quote_reference: string | null; quote_status: string | null;
  // what we already know was sent / booked for this phone number
  m_quote_ref: string | null; m_quote_status: string | null; m_quote_price: number | null; m_quote_currency: string | null;
  m_fu_price: number | null; m_fu_status: string | null;
  sent_detail: string | null; sent_at: string | null; nudged_at: string | null;
  /** owner's own marks */
  hot: boolean | null; contacted_at: string | null; remind_on: string | null; contact_count: number;
  /** the customer wrote again by email and nobody marked it as seen */
  email_in: string | null; email_in_at: string | null;
  other_refs: string[]; stage: Stage; price_line: string | null;
  /** "lead" = lead_inbox row; "booking" = a quotation made on Ride Desk / Quotations that has no lead row */
  kind: "lead" | "booking"; booking_id: string | null;
  /** bookings only: how the quotation PDF went out */
  sent_via: string | null;
};

export async function getUpcoming(opts: { sync?: boolean } = {}): Promise<{ rows: UpcomingLead[]; today: string; syncError?: string }> {
  const sync = opts.sync === false ? { added: 0 } as { added: number; error?: string } : await syncWebsiteLeads();
  const today = ksaToday();
  const raw = await prisma.$queryRawUnsafe<Omit<UpcomingLead, "other_refs" | "stage" | "price_line" | "kind" | "booking_id" | "sent_via">[]>(
    `SELECT l.id::text, l.reference, l.source, l.status, l.customer_name, l.customer_phone, l.customer_email, l.language, l.pickup, l.dropoff,
            l.trip_date::text, l.trip_time, l.trip_type, l.passengers, l.luggage, l.vehicle, l.notes, l.raw_text, l.prior_quote_text, l.missing,
            l.received_at::text, CASE WHEN l.trip_date IS NULL THEN NULL ELSE (l.trip_date - $1::date)::int END AS days_left,
            q.quote_reference, q.status::text AS quote_status,
            CASE WHEN l.status <> 'lost' AND q.status::text IN ('confirmed','assigned','completed') THEN 'converted' ELSE l.status END AS effective_status,
            mq.quote_reference AS m_quote_ref, mq.status AS m_quote_status, mq.quoted_price AS m_quote_price, mq.currency AS m_quote_currency,
            mf.quoted_price AS m_fu_price, mf.status AS m_fu_status,
            ps.detail AS sent_detail, ps.created_at AS sent_at, nd.created_at AS nudged_at,
            (SELECT a.kind = 'hot' FROM lead_activity a WHERE a.lead_id = l.id AND a.kind IN ('hot','unhot') ORDER BY a.created_at DESC LIMIT 1) AS hot,
            (SELECT max(a.created_at)::text FROM lead_activity a WHERE a.lead_id = l.id AND a.kind = 'contacted') AS contacted_at,
            (SELECT a.detail FROM lead_activity a WHERE a.lead_id = l.id AND a.kind = 'remind' ORDER BY a.created_at DESC LIMIT 1) AS remind_on,
            (SELECT count(*)::int FROM lead_activity a WHERE a.lead_id = l.id AND a.kind IN ('price_sent','nudged','contacted','info_asked')) AS contact_count,
            em.detail AS email_in, em.created_at AS email_in_at
       FROM lead_inbox l
       LEFT JOIN quotations q ON q.id = l.quotation_id
       LEFT JOIN LATERAL (
         SELECT q2.quote_reference, q2.status::text AS status, q2.quoted_price::float AS quoted_price, q2.currency
           FROM quotations q2
          WHERE ${PKEY("l.customer_phone")} IS NOT NULL AND ${PKEY("q2.customer_phone")} = ${PKEY("l.customer_phone")}
            AND COALESCE(q2.is_test,false) = false AND q2.status::text <> 'cancelled'
            AND (q2.quoted_price IS NOT NULL OR q2.status::text IN ('confirmed','assigned','completed'))
            AND (q2.trip_date >= $1::date - 1 OR q2.created_at > l.received_at - interval '2 days')
          ORDER BY (q2.status::text IN ('confirmed','assigned','completed')) DESC, q2.created_at DESC LIMIT 1) mq ON true
       LEFT JOIN LATERAL (
         SELECT f.quoted_price::float AS quoted_price, f.status
           FROM quote_followups f
          WHERE (f.source_lead_id = l.id::text)
             OR (${PKEY("l.customer_phone")} IS NOT NULL AND ${PKEY("f.customer_phone")} = ${PKEY("l.customer_phone")} AND f.created_at > l.received_at - interval '2 days')
          ORDER BY f.created_at DESC LIMIT 1) mf ON true
       LEFT JOIN LATERAL (SELECT a.detail, a.created_at::text FROM lead_activity a WHERE a.lead_id = l.id AND a.kind = 'price_sent' ORDER BY a.created_at DESC LIMIT 1) ps ON true
       LEFT JOIN LATERAL (SELECT a.created_at::text FROM lead_activity a WHERE a.lead_id = l.id AND a.kind = 'nudged' ORDER BY a.created_at DESC LIMIT 1) nd ON true
       LEFT JOIN LATERAL (SELECT a.detail, a.created_at::text FROM lead_activity a WHERE a.lead_id = l.id AND a.kind = 'email_in'
                            AND NOT EXISTS (SELECT 1 FROM lead_activity s WHERE s.lead_id = l.id AND s.kind = 'email_seen' AND s.created_at > a.created_at)
                          ORDER BY a.created_at DESC LIMIT 1) em ON true
      WHERE l.status <> 'lost' AND l.processing_status = 'ok'
        AND (l.trip_date >= $1::date OR (l.trip_date IS NULL AND l.received_at > now() - interval '21 days'))
      ORDER BY l.trip_date NULLS LAST, l.trip_time NULLS LAST, l.received_at DESC
      LIMIT 400`, today);

  // One card per person + trip date. Extra enquiries from the same number for the same day are folded in.
  const groups = new Map<string, UpcomingLead>();
  for (const r of raw) {
    const digits = (r.customer_phone ?? "").replace(/\D/g, "").slice(-9);
    const key = digits ? `${digits}|${r.trip_date ?? ""}` : r.id;
    const stage: Stage =
      r.effective_status === "converted" || r.status === "confirmed" || ["confirmed", "assigned", "completed"].includes(r.m_quote_status ?? "") || r.m_fu_status === "confirmed"
        ? "confirmed"
        : r.sent_at || ["quotation_sent", "follow_up"].includes(r.status) || r.m_quote_price != null || r.m_fu_price != null
          ? "sent"
          : "pending";
    const price_line = priceLine(r);
    const row: UpcomingLead = { ...r, other_refs: [], stage, price_line, kind: "lead", booking_id: null, sent_via: null };
    const g = groups.get(key);
    if (!g) groups.set(key, row);
    else {
      g.other_refs.push(r.reference);
      const rank = { pending: 0, sent: 1, confirmed: 2 } as const;
      if (rank[stage] > rank[g.stage]) { g.stage = stage; g.price_line = g.price_line ?? price_line; }
      for (const k of ["pickup", "dropoff", "trip_time", "vehicle", "luggage", "customer_email", "customer_name"] as const) if (!g[k] && r[k]) (g as Record<string, unknown>)[k] = r[k];
      g.hot = g.hot || r.hot;
      g.remind_on = [g.remind_on, r.remind_on].filter(Boolean).sort().pop() ?? null;
      g.contact_count += r.contact_count;
      g.sent_at = [g.sent_at, r.sent_at].filter(Boolean).sort().pop() ?? null;
      g.nudged_at = [g.nudged_at, r.nudged_at].filter(Boolean).sort().pop() ?? null;
      g.contacted_at = [g.contacted_at, r.contacted_at].filter(Boolean).sort().pop() ?? null;
      if (!g.email_in && r.email_in) { g.email_in = r.email_in; g.email_in_at = r.email_in_at; }
      if (g.passengers == null && r.passengers != null) g.passengers = r.passengers;
    }
  }
  // Rides priced or booked on Ride Desk / Quotations (WhatsApp chats) live only in `quotations`. Show the upcoming
  // ones too, unless a lead card above already represents them.
  const shownRefs = new Set<string>();
  for (const g of groups.values()) for (const r of [g.m_quote_ref, g.quote_reference]) if (r) shownRefs.add(r);
  const shownKeys = new Set([...groups.keys()]);
  const qs = await prisma.$queryRawUnsafe<{ id: string; quote_reference: string; source: string | null; status: string; customer_name: string; customer_phone: string | null; customer_email: string | null;
      pickup: string | null; dropoff: string | null; trip_date: string; trip_time: string | null; passengers: number | null; luggage: string | null; vehicle: string | null;
      quoted_price: number | null; currency: string | null; created_at: string; days_left: number; sent_at: string | null; sent_via: string | null; nudged_at: string | null }[]>(
    `SELECT id::text, quote_reference, source::text, status::text, customer_name, customer_phone, customer_email, pickup_location AS pickup, drop_location AS dropoff,
            trip_date::text, trip_time::text, passengers_count AS passengers, luggage_notes AS luggage, vehicle_type_requested::text AS vehicle,
            quoted_price::float, currency, created_at::text, (trip_date - $1::date)::int AS days_left, sent_at::text, sent_via::text, followup_at::text AS nudged_at
       FROM quotations
      WHERE COALESCE(is_test,false) = false AND trip_date >= $1::date AND status::text IN ('quoted','confirmed','assigned')
      ORDER BY trip_date, trip_time NULLS LAST LIMIT 300`, today);
  const extra: UpcomingLead[] = [];
  for (const q of qs) {
    const digits = (q.customer_phone ?? "").replace(/\D/g, "").slice(-9);
    if (shownRefs.has(q.quote_reference) || (digits && shownKeys.has(`${digits}|${q.trip_date}`))) continue;
    const stage: Stage = q.status === "quoted" ? "sent" : "confirmed";
    extra.push({
      id: q.id, reference: q.quote_reference, source: q.source === "website" ? "website_request" : q.source === "email" ? "email" : "whatsapp_paste",
      status: q.status, effective_status: q.status, customer_name: q.customer_name, customer_phone: q.customer_phone, customer_email: q.customer_email, language: null,
      pickup: q.pickup, dropoff: q.dropoff, trip_date: q.trip_date, trip_time: q.trip_time, trip_type: null, passengers: q.passengers, luggage: q.luggage, vehicle: q.vehicle,
      notes: null, raw_text: null, prior_quote_text: null, missing: [], received_at: q.created_at, days_left: q.days_left,
      quote_reference: q.quote_reference, quote_status: q.status, m_quote_ref: q.quote_reference, m_quote_status: q.status, m_quote_price: q.quoted_price, m_quote_currency: q.currency,
      m_fu_price: null, m_fu_status: null, sent_detail: null, sent_at: q.sent_at, nudged_at: q.nudged_at, hot: null, contacted_at: null, remind_on: null, contact_count: 0, email_in: null, email_in_at: null, other_refs: [], stage,
      price_line: q.quoted_price != null ? `${q.currency ?? "SAR"} ${q.quoted_price.toLocaleString("en-US")} (${q.quote_reference})` : null,
      kind: "booking", booking_id: q.id, sent_via: q.sent_via,
    });
  }
  const rows = [...groups.values(), ...extra].sort((a, b) =>
    (a.trip_date ?? "9999").localeCompare(b.trip_date ?? "9999") || (a.trip_time ?? "99").localeCompare(b.trip_time ?? "99"));
  return { rows, today, syncError: sync.error };
}

function priceLine(r: Pick<UpcomingLead, "sent_detail" | "m_quote_price" | "m_quote_currency" | "m_quote_ref" | "m_fu_price" | "prior_quote_text">): string | null {
  if (r.sent_detail) {
    try {
      const d = JSON.parse(r.sent_detail) as { options: PriceOption[]; currency: string };
      if (d.options.length) return d.options.map((o) => `${o.label} ${d.currency} ${o.price.toLocaleString("en-US")}`).join(" · ");
    } catch { /* fall through */ }
  }
  if (r.m_quote_price != null) return `${r.m_quote_currency ?? "SAR"} ${r.m_quote_price.toLocaleString("en-US")}${r.m_quote_ref ? ` (${r.m_quote_ref})` : ""}`;
  if (r.m_fu_price != null) return `SAR ${r.m_fu_price.toLocaleString("en-US")} (Follow-ups)`;
  return null;
}

/** Owner clicked "Send on WhatsApp" / "Already sent" with these options. Never confirms a booking. */
export async function markPriceSent(leadId: string, input: { options: PriceOption[]; currency: string; lang: string; message?: string }, actor: string) {
  const options = (input.options ?? [])
    .map((o) => ({ label: String(o.label ?? "").trim().slice(0, 60), price: Number(o.price) }))
    .filter((o) => o.label && Number.isFinite(o.price) && o.price > 0 && o.price < 10_000_000);
  if (!options.length) throw new Error("Enter at least one price");
  const currency = /^[A-Z]{3}$/.test(input.currency) ? input.currency : "SAR";
  const lead = (await prisma.$queryRawUnsafe<{ id: string; status: string; customer_name: string | null; customer_phone: string | null; customer_email: string | null; pickup: string | null; dropoff: string | null; trip_date: string | null; trip_time: string | null; trip_type: string | null; vehicle: string | null; passengers: number | null; luggage: string | null }[]>(
    `SELECT id::text, status, customer_name, customer_phone, customer_email, pickup, dropoff, trip_date::text, trip_time, trip_type, vehicle, passengers, luggage FROM lead_inbox WHERE id = $1::uuid`, leadId))[0];
  if (!lead) throw new Error("Lead not found");
  const line = `Sent on WhatsApp ${ksaToday()}: ${options.map((o) => `${o.label} ${currency} ${o.price}`).join(" · ")}`;
  await prisma.$executeRawUnsafe(
    `UPDATE lead_inbox SET prior_quote_text = $2, status = CASE WHEN status IN ('confirmed','converted') THEN status ELSE 'quotation_sent' END, updated_at = now() WHERE id = $1::uuid`,
    leadId, line);
  await logLeadActivity(leadId, "price_sent", JSON.stringify({ options, currency, lang: input.lang === "ar" ? "ar" : "en" }), actor);
  // Feed the existing Follow-ups tracker (its daily cron emails the owner when the trip is close and still unconfirmed).
  try {
    await createFollowUp({
      customer_name: lead.customer_name || "No name", customer_phone: lead.customer_phone, customer_email: lead.customer_email,
      pickup: lead.pickup, dropoff: lead.dropoff, trip_date: lead.trip_date, trip_time: lead.trip_time, trip_type: lead.trip_type,
      vehicle: options[0].label, passengers: lead.passengers == null ? null : String(lead.passengers), luggage: lead.luggage,
      quoted_price: options[0].price, notes: options.length > 1 ? `Options sent: ${options.map((o) => `${o.label} ${currency} ${o.price}`).join(", ")}` : null,
      source_lead_id: leadId,
    });
  } catch (e) {
    console.error("follow-up create failed (non-fatal):", e);
  }
}

export const SIMPLE_ACTIONS = ["lost", "info_asked", "nudged", "reopen", "contacted", "hot", "unhot", "regret_sent", "missed_closed", "email_seen", "remind", "price_given", "price_undo"] as const;
export type SimpleAction = (typeof SIMPLE_ACTIONS)[number];

export async function markLeadSimple(leadId: string, action: SimpleAction, actor: string, note?: string) {
  if (action === "hot" || action === "unhot" || action === "email_seen") {
    await logLeadActivity(leadId, action, note ?? null, actor);
    return;
  }
  if (action === "remind") {
    await logLeadActivity(leadId, "remind", new Date(Date.now() + 27 * 3600 * 1000).toISOString().slice(0, 10), actor); // tomorrow, Riyadh date
    return;
  }
  if (action === "price_undo") {
    // "I did not send it": keep the note as history under another name, so the lead asks for a price again.
    const undone = await prisma.$queryRawUnsafe<{ id: string }[]>(
      `UPDATE lead_activity SET kind = 'price_undone' WHERE id = (SELECT id FROM lead_activity WHERE lead_id = $1::uuid AND kind = 'price_sent' ORDER BY created_at DESC LIMIT 1)
         AND created_at > now() - interval '1 day' RETURNING id::text`, leadId);
    if (!undone.length) throw new Error("There is no price from today to take back");
    const before = await prisma.$queryRawUnsafe<{ n: number }[]>(`SELECT count(*)::int n FROM lead_activity WHERE lead_id = $1::uuid AND kind = 'price_sent'`, leadId);
    if (!before[0]?.n) {
      await prisma.$executeRawUnsafe(`UPDATE lead_inbox SET status = 'new', prior_quote_text = CASE WHEN prior_quote_text LIKE 'Sent on WhatsApp %' THEN NULL ELSE prior_quote_text END, updated_at = now() WHERE id = $1::uuid AND status = 'quotation_sent'`, leadId);
      // The reminder row made together with that price.
      await prisma.$executeRawUnsafe(`DELETE FROM quote_followups WHERE source_lead_id = $1 AND status = 'quoted' AND followup_count = 0 AND created_at > now() - interval '1 day'`, leadId);
    }
    await logLeadActivity(leadId, "note", "Price was not sent after all", actor);
    return;
  }
  if (action === "price_given") {
    // She gave the price in the chat and does not remember or need the amount here.
    await prisma.$executeRawUnsafe(`UPDATE lead_inbox SET status = 'quotation_sent', updated_at = now() WHERE id = $1::uuid AND status NOT IN ('confirmed','converted')`, leadId);
    await logLeadActivity(leadId, "price_sent", JSON.stringify({ options: [], currency: "SAR", lang: "en" }), actor);
    return;
  }
  if (action === "regret_sent" || action === "missed_closed") {
    // Close every unanswered past enquiry of the same person, so nobody gets the apology twice.
    const closed = await prisma.$queryRawUnsafe<{ id: string }[]>(
      `UPDATE lead_inbox l SET status = 'lost', updated_at = now()
         FROM lead_inbox me
        WHERE me.id = $1::uuid AND (l.id = me.id OR (${PKEY("l.customer_phone")} = ${PKEY("me.customer_phone")} AND l.trip_date < $2::date))
          AND l.status IN (${MISSED_STATUSES}) RETURNING l.id::text`, leadId, ksaToday());
    for (const c of closed) await logLeadActivity(c.id, action, action === "regret_sent" ? "Apology opened in WhatsApp Business (trip date passed without a price)" : "Closed without a message", actor);
    return;
  }
  if (action === "contacted") {
    await prisma.$executeRawUnsafe(`UPDATE lead_inbox SET status = 'contacted', updated_at = now() WHERE id = $1::uuid AND status IN ('new','unreviewed')`, leadId);
    await logLeadActivity(leadId, "contacted", note ?? null, actor);
    return;
  }
  if (action === "lost") {
    await prisma.$executeRawUnsafe(`UPDATE lead_inbox SET status = 'lost', updated_at = now() WHERE id = $1::uuid`, leadId);
    await prisma.$executeRawUnsafe(`UPDATE quote_followups SET status = 'lost', updated_at = now() WHERE source_lead_id = $1 AND status IN ('quoted','followed_up')`, leadId);
  } else if (action === "info_asked") {
    await prisma.$executeRawUnsafe(`UPDATE lead_inbox SET status = 'awaiting_info', updated_at = now() WHERE id = $1::uuid AND status IN ('new','unreviewed','contacted')`, leadId);
  } else if (action === "nudged") {
    await prisma.$executeRawUnsafe(`UPDATE quote_followups SET last_followup_at = now(), followup_count = followup_count + 1, status = CASE WHEN status = 'quoted' THEN 'followed_up' ELSE status END, updated_at = now() WHERE source_lead_id = $1`, leadId);
  } else {
    await prisma.$executeRawUnsafe(`UPDATE lead_inbox SET status = 'new', updated_at = now() WHERE id = $1::uuid`, leadId);
  }
  await logLeadActivity(leadId, action === "lost" ? "status_changed" : action, note ?? (action === "lost" ? "Marked not interested from Upcoming board" : null), actor);
}

export type SendLeadRow = {
  id: string; reference: string; status: string; customer_name: string | null; customer_phone: string | null; customer_email: string | null; language: string | null; pickup: string | null; dropoff: string | null;
  trip_date: string | null; trip_time: string | null; trip_type: string | null; passengers: number | null; luggage: string | null; vehicle: string | null; notes: string | null; raw_text: string | null; missing: string[];
  days_left: number | null; sent_detail: string | null; sent_at: string | null; q_ref: string | null; q_price: number | null; q_currency: string | null; booked: boolean;
};
/** One lead for the send page (/admin/send/:id), with the last price this person already got. */
export async function getSendLead(id: string): Promise<(SendLeadRow & { price_line: string | null }) | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const r = (await prisma.$queryRawUnsafe<SendLeadRow[]>(
    `SELECT l.id::text, l.reference, l.status, l.customer_name, l.customer_phone, l.customer_email, l.language, l.pickup, l.dropoff, l.trip_date::text, l.trip_time, l.trip_type, l.passengers, l.luggage, l.vehicle,
            l.notes, l.raw_text, l.missing, (l.trip_date - $2::date)::int AS days_left, ps.detail AS sent_detail, ps.created_at AS sent_at,
            q.quote_reference AS q_ref, q.quoted_price::float AS q_price, q.currency AS q_currency, (l.status IN ('confirmed','converted') OR COALESCE(q.status::text IN ('confirmed','assigned','completed'), false)) AS booked
       FROM lead_inbox l
       LEFT JOIN LATERAL (SELECT a.detail, a.created_at::text FROM lead_activity a WHERE a.lead_id = l.id AND a.kind = 'price_sent' ORDER BY a.created_at DESC LIMIT 1) ps ON true
       LEFT JOIN LATERAL (SELECT q2.* FROM quotations q2 WHERE (q2.id = l.quotation_id OR ${PKEY("q2.customer_phone")} = ${PKEY("l.customer_phone")}) AND NOT COALESCE(q2.is_test,false)
            AND q2.status::text <> 'cancelled' AND q2.quoted_price IS NOT NULL AND q2.trip_date >= $2::date - 1 ORDER BY (q2.id = l.quotation_id) DESC NULLS LAST, q2.created_at DESC LIMIT 1) q ON true
      WHERE l.id = $1::uuid`, id, ksaToday()))[0];
  if (!r) return null;
  const line = priceLine({ sent_detail: r.sent_detail, m_quote_price: r.q_price, m_quote_currency: r.q_currency, m_quote_ref: r.q_ref, m_fu_price: null, prior_quote_text: null });
  return { ...r, price_line: line ?? (r.sent_at || ["quotation_sent", "follow_up"].includes(r.status) ? "" : null) };
}

// ── Missed leads: the trip date passed and no price was ever sent ───────────────────────────────
const MISSED_STATUSES = `'new','unreviewed','contacted','awaiting_info','quotation_in_prep','follow_up'`;
const MISSED_DAYS = 45;

export type MissedLead = {
  id: string; reference: string; source: string; customer_name: string | null; customer_phone: string | null; customer_email: string | null; language: string | null;
  pickup: string | null; dropoff: string | null; trip_date: string; days_ago: number; received_at: string; contacted_at: string | null;
};

/** One row per person. Anyone with a quotation, a follow-up, a sent price or a newer upcoming trip is left out. */
export async function getMissed(): Promise<MissedLead[]> {
  const rows = await prisma.$queryRawUnsafe<MissedLead[]>(
    `SELECT l.id::text, l.reference, l.source, l.customer_name, l.customer_phone, l.customer_email, l.language, l.pickup, l.dropoff,
            l.trip_date::text, ($1::date - l.trip_date)::int AS days_ago, l.received_at::text,
            (SELECT max(a.created_at)::text FROM lead_activity a WHERE a.lead_id = l.id AND a.kind = 'contacted') AS contacted_at
       FROM lead_inbox l
      WHERE l.processing_status = 'ok' AND l.status IN (${MISSED_STATUSES}) AND l.quotation_id IS NULL
        AND l.trip_date < $1::date AND l.trip_date >= $1::date - ${MISSED_DAYS}
        AND COALESCE(l.customer_name,'') !~* '^test\\M'
        AND NOT EXISTS (SELECT 1 FROM lead_activity a WHERE a.lead_id = l.id AND a.kind = 'price_sent')
        AND NOT EXISTS (SELECT 1 FROM quotations q WHERE q.created_at > l.received_at - interval '2 days'
              AND (${PKEY("q.customer_phone")} = ${PKEY("l.customer_phone")} OR lower(q.customer_email) = lower(NULLIF(l.customer_email,''))))
        AND NOT EXISTS (SELECT 1 FROM quote_followups f WHERE f.source_lead_id = l.id::text OR ${PKEY("f.customer_phone")} = ${PKEY("l.customer_phone")})
        AND NOT EXISTS (SELECT 1 FROM lead_inbox n WHERE n.trip_date >= $1::date AND ${PKEY("n.customer_phone")} = ${PKEY("l.customer_phone")})
      ORDER BY l.trip_date DESC, l.received_at DESC LIMIT 500`, ksaToday());
  const seen = new Set<string>();
  return rows.filter((r) => {
    const k = (r.customer_phone ?? "").replace(/\D/g, "").slice(-9) || r.customer_email?.toLowerCase() || r.id;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ── Price was sent, the date passed, no answer ──────────────────────────────────────────────────
export type PastPriced = {
  id: string; kind: "lead" | "booking"; reference: string; customer_name: string | null; customer_phone: string | null; customer_email: string | null; language: string | null;
  pickup: string | null; dropoff: string | null; trip_date: string; days_ago: number; price: number | null; currency: string | null; asked_at: string | null;
};
/** Open quotations and priced leads whose date is over: ask once, then close. One row per person. */
export async function getPastPriced(): Promise<PastPriced[]> {
  const rows = await prisma.$queryRawUnsafe<PastPriced[]>(
    `SELECT * FROM (
       SELECT q.id::text, 'booking' AS kind, q.quote_reference AS reference, q.customer_name, q.customer_phone, q.customer_email, NULL::text AS language, q.pickup_location AS pickup,
              q.drop_location AS dropoff, q.trip_date::text, ($1::date - q.trip_date)::int AS days_ago, q.quoted_price::float AS price, q.currency,
              CASE WHEN q.followup_at >= (q.trip_date + 1)::timestamptz THEN q.followup_at::text END AS asked_at
         FROM quotations q
        WHERE NOT COALESCE(q.is_test,false) AND q.status::text IN ('new','quoted') AND q.quoted_price IS NOT NULL
          AND q.trip_date < $1::date AND q.trip_date >= $1::date - ${MISSED_DAYS}
          AND NOT EXISTS (SELECT 1 FROM quotations b WHERE b.id <> q.id AND b.status::text IN ('confirmed','assigned','completed') AND b.trip_date >= q.trip_date - 7 AND ${PKEY("b.customer_phone")} = ${PKEY("q.customer_phone")})
       UNION ALL
       SELECT l.id::text, 'lead', l.reference, l.customer_name, l.customer_phone, l.customer_email, l.language, l.pickup, l.dropoff, l.trip_date::text,
              ($1::date - l.trip_date)::int, NULL, NULL,
              (SELECT max(a.created_at)::text FROM lead_activity a WHERE a.lead_id = l.id AND a.kind = 'nudged' AND a.created_at >= (l.trip_date + 1)::timestamptz)
         FROM lead_inbox l
        WHERE l.processing_status = 'ok' AND l.status IN ('quotation_sent','follow_up') AND l.quotation_id IS NULL
          AND l.trip_date < $1::date AND l.trip_date >= $1::date - ${MISSED_DAYS}
          AND NOT EXISTS (SELECT 1 FROM quotations b WHERE b.created_at > l.received_at - interval '2 days' AND ${PKEY("b.customer_phone")} = ${PKEY("l.customer_phone")})
     ) x ORDER BY trip_date DESC LIMIT 300`, ksaToday());
  const seen = new Set<string>();
  return rows.filter((r) => {
    const k = (r.customer_phone ?? "").replace(/\D/g, "").slice(-9) || r.customer_email?.toLowerCase() || r.id;
    return seen.has(k) ? false : (seen.add(k), true);
  });
}

// ── Marketing list ──────────────────────────────────────────────────────────────────────────────
export type MarketingContact = {
  contact_key: string; name: string | null; phone: string | null; email: string | null; language: string | null;
  last_trip: string | null; last_route: string | null; enquiries: number; is_customer: boolean; first_seen: string; opted_out: boolean;
};
export type MarketingFilter = { q?: string; type?: "customer" | "lead" | ""; has?: "email" | "phone" | ""; page?: number; pageSize?: number; includeOptedOut?: boolean; all?: boolean };

const MARKETING_CTE = `
  WITH src AS (
    SELECT customer_name AS name, customer_phone AS phone, lower(NULLIF(trim(customer_email),'')) AS email, language,
           pickup, dropoff, trip_date, received_at AS at, false AS customer
      FROM lead_inbox
     WHERE processing_status = 'ok' AND (trip_date < $1::date OR (trip_date IS NULL AND received_at < now() - interval '21 days'))
    UNION ALL
    SELECT customer_name, customer_phone, lower(NULLIF(trim(customer_email),'')), NULL,
           pickup_location, drop_location, trip_date, created_at, status::text = 'completed'
      FROM quotations
     WHERE COALESCE(is_test,false) = false AND trip_date < $1::date
  ), keyed AS (
    SELECT *, COALESCE(${PKEY("phone")}, email) AS k FROM src
  ), agg AS (
    SELECT k AS contact_key,
           (array_agg(name ORDER BY at DESC) FILTER (WHERE NULLIF(trim(name),'') IS NOT NULL))[1] AS name,
           (array_agg(phone ORDER BY at DESC) FILTER (WHERE NULLIF(trim(phone),'') IS NOT NULL))[1] AS phone,
           (array_agg(email ORDER BY at DESC) FILTER (WHERE email IS NOT NULL))[1] AS email,
           (array_agg(language ORDER BY at DESC) FILTER (WHERE language IS NOT NULL))[1] AS language,
           max(trip_date)::text AS last_trip,
           (array_agg(COALESCE(pickup,'?') || ' → ' || COALESCE(dropoff,'?') ORDER BY trip_date DESC NULLS LAST) FILTER (WHERE pickup IS NOT NULL OR dropoff IS NOT NULL))[1] AS last_route,
           count(*)::int AS enquiries, bool_or(customer) AS is_customer, min(at)::date::text AS first_seen
      FROM keyed WHERE k IS NOT NULL GROUP BY k
  )`;

async function optoutTableExists(): Promise<boolean> {
  const r = await prisma.$queryRawUnsafe<{ ok: boolean }[]>(`SELECT to_regclass('public.marketing_optout') IS NOT NULL AS ok`);
  return !!r[0]?.ok;
}

export async function listMarketing(f: MarketingFilter): Promise<{ rows: MarketingContact[]; total: number; stats: { all: number; customers: number; withEmail: number; optedOut: number }; optoutReady: boolean }> {
  const optoutReady = await optoutTableExists();
  const oo = optoutReady ? `EXISTS (SELECT 1 FROM marketing_optout o WHERE o.contact_key = a.contact_key)` : `false`;
  const where: string[] = [];
  const args: unknown[] = [ksaToday()];
  if (f.q?.trim()) { args.push(`%${f.q.trim()}%`); const p = `$${args.length}`; where.push(`(a.name ILIKE ${p} OR a.phone ILIKE ${p} OR a.email ILIKE ${p} OR a.last_route ILIKE ${p})`); }
  if (f.type === "customer") where.push("a.is_customer");
  if (f.type === "lead") where.push("NOT a.is_customer");
  if (f.has === "email") where.push("a.email IS NOT NULL");
  if (f.has === "phone") where.push("a.phone IS NOT NULL");
  if (!f.includeOptedOut) where.push(`NOT ${oo}`);
  const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const statsRow = (await prisma.$queryRawUnsafe<{ all: number; customers: number; with_email: number; opted_out: number }[]>(
    `${MARKETING_CTE} SELECT count(*)::int AS all, count(*) FILTER (WHERE is_customer)::int AS customers, count(*) FILTER (WHERE email IS NOT NULL)::int AS with_email,
            count(*) FILTER (WHERE ${oo})::int AS opted_out FROM agg a`, ksaToday()))[0];
  const total = (await prisma.$queryRawUnsafe<{ n: number }[]>(`${MARKETING_CTE} SELECT count(*)::int n FROM agg a ${w}`, ...args))[0]?.n ?? 0;
  const pageSize = f.all ? 100000 : Math.min(Math.max(f.pageSize ?? 50, 1), 200);
  const offset = f.all ? 0 : (Math.max(f.page ?? 1, 1) - 1) * pageSize;
  const rows = await prisma.$queryRawUnsafe<MarketingContact[]>(
    `${MARKETING_CTE} SELECT a.*, ${oo} AS opted_out FROM agg a ${w} ORDER BY a.last_trip DESC NULLS LAST, a.first_seen DESC LIMIT ${pageSize} OFFSET ${offset}`, ...args);
  return { rows, total, stats: { all: statsRow?.all ?? 0, customers: statsRow?.customers ?? 0, withEmail: statsRow?.with_email ?? 0, optedOut: statsRow?.opted_out ?? 0 }, optoutReady };
}

export async function setOptOut(contactKey: string, optOut: boolean, reason?: string) {
  if (!(await optoutTableExists())) throw new Error("Opt-out needs database migration 0039_marketing_optout.sql — not applied yet");
  const key = contactKey.trim().toLowerCase().slice(0, 200);
  if (!key) throw new Error("Missing contact");
  if (optOut) await prisma.$executeRawUnsafe(`INSERT INTO marketing_optout (contact_key, reason) VALUES ($1,$2) ON CONFLICT (contact_key) DO NOTHING`, key, reason ?? null);
  else await prisma.$executeRawUnsafe(`DELETE FROM marketing_optout WHERE contact_key = $1`, key);
}
