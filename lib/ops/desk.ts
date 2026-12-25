// Ride Desk: the one simple flow the owner works in.
//   1 Enquiry (paste chat) -> 2 Quotation created (PDF preview) -> 3 Sent -> 4 Booking confirmed -> 5 Ride completed
//   (completing records the payment and, if the client has an email, sends the receipt with the Trustpilot BCC).
// Built on the existing quotation / payment / comms functions — nothing here bypasses their audit trails.
import { prisma } from "@/lib/prisma";
import { createManualQuotation, updateQuotationStatus, type LeadSource, type TripType } from "@/lib/supabase/quotations";
import { recordPayment } from "@/lib/ops/payments";
import { sendOpsEmail } from "@/lib/ops/comms";
import { logLeadActivity } from "@/lib/ops/leads";
import { captureVersionSafe } from "@/lib/ops/versions";
import { joinNotes, reusablePart, splitNotes, type QuoteTemplate } from "@/lib/ops/quote-template";

export type DeskCard = {
  id: string;
  ref: string;
  name: string;
  phone: string | null;
  email: string | null;
  pickup: string;
  dropoff: string;
  trip_date: string | null;
  trip_time: string | null;
  price: number | null;
  currency: string;
  status: "new" | "quoted" | "confirmed" | "assigned" | "completed" | "cancelled";
  source: string;
  sent_at: string | null;
  sent_via: string | null;
  receipt_sent_at: string | null;
  review_invited_at: string | null;
  payment_status: string | null;
  created_at: string;
};

/** A completed ride whose books are not closed yet (driver or driver cost missing). */
export type FinishRow = DeskCard & { paid: number | null; driver_name: string | null; partner_id: string | null; driver_cost: number | null };

export type DeskBoard = { quoted: DeskCard[]; upcoming: DeskCard[]; toComplete: DeskCard[]; done: DeskCard[]; toFinish: FinishRow[] };

/** The template (payment / included / not included / terms) of the most recent real quotation that has one.
 *  New quotations start from it, so every quote looks like the last one the owner sent. */
export async function getLastTemplate(excludeId?: string | null): Promise<{ ref: string; template: Partial<QuoteTemplate> } | null> {
  const rows = await prisma.$queryRawUnsafe<{ ref: string; notes: string }[]>(
    `SELECT quote_reference AS ref, luggage_notes AS notes FROM quotations
      WHERE NOT is_test AND ($1::text IS NULL OR id::text <> $1::text)
        AND luggage_notes ~ '(PAYMENT|INCLUDED|TERMS|ITINERARY):'
      ORDER BY created_at DESC LIMIT 1`, excludeId ?? null);
  if (!rows.length) return null;
  return { ref: rows[0].ref, template: reusablePart(splitNotes(rows[0].notes).template) };
}

/** A lead from the Leads page, ready for the quotation form. Price = the first option already sent to the customer. */
export type LeadDraft = {
  id: string; ref: string; source: string; raw_text: string | null; customer_name: string | null; customer_phone: string | null; customer_email: string | null;
  pickup: string | null; dropoff: string | null; trip_date: string | null; trip_time: string | null; trip_type: string | null; passengers: number | null;
  luggage: string | null; vehicle: string | null; notes: string | null; quotation_id: string | null; quotation_ref: string | null; sent_detail: string | null;
};
export async function getLeadDraft(id: string): Promise<LeadDraft | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return (await prisma.$queryRawUnsafe<LeadDraft[]>(
    `SELECT l.id::text, l.reference AS ref, l.source, l.raw_text, l.customer_name, l.customer_phone, l.customer_email, l.pickup, l.dropoff, l.trip_date::text,
            left(l.trip_time, 5) AS trip_time, l.trip_type, l.passengers, l.luggage, l.vehicle, l.notes, l.quotation_id::text, q.quote_reference AS quotation_ref,
            (SELECT a.detail FROM lead_activity a WHERE a.lead_id = l.id AND a.kind = 'price_sent' ORDER BY a.created_at DESC LIMIT 1) AS sent_detail
       FROM lead_inbox l LEFT JOIN quotations q ON q.id = l.quotation_id WHERE l.id = $1::uuid`, id))[0] ?? null;
}

const COLS = `id::text, quote_reference AS ref, customer_name AS name, customer_phone AS phone, customer_email AS email,
  pickup_location AS pickup, drop_location AS dropoff, trip_date::text, to_char(trip_time,'HH24:MI') AS trip_time,
  quoted_price::float AS price, COALESCE(currency,'SAR') AS currency, status::text, source::text, sent_at::text, sent_via::text,
  receipt_sent_at::text, review_invited_at::text, payment_status::text, created_at::text`;

/** Riyadh "today" as YYYY-MM-DD. */
const ksaToday = () => new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);

export async function getBoard(): Promise<DeskBoard> {
  const today = ksaToday();
  const [open, done, toFinish] = await Promise.all([
    prisma.$queryRawUnsafe<DeskCard[]>(
      `SELECT ${COLS} FROM quotations
        WHERE NOT is_test AND status IN ('new','quoted','confirmed','assigned')
        ORDER BY trip_date NULLS LAST, trip_time NULLS LAST LIMIT 300`),
    prisma.$queryRawUnsafe<DeskCard[]>(
      `SELECT ${COLS} FROM quotations WHERE NOT is_test AND status = 'completed'
        ORDER BY trip_date DESC NULLS LAST LIMIT 12`),
    prisma.$queryRawUnsafe<FinishRow[]>(
      `SELECT ${COLS}, actual_amount_paid::float AS paid, driver_name, partner_id::text, driver_cost::float
         FROM quotations
        WHERE NOT is_test AND status = 'completed'
          AND (driver_cost IS NULL OR (partner_id IS NULL AND driver_name IS NULL))
        ORDER BY trip_date DESC NULLS LAST LIMIT 60`),
  ]);
  const quoted = open.filter((c) => c.status === "new" || c.status === "quoted");
  const booked = open.filter((c) => c.status === "confirmed" || c.status === "assigned");
  return {
    quoted,
    // A booked ride whose date has arrived needs the owner's "Ride completed" click.
    upcoming: booked.filter((c) => !c.trip_date || c.trip_date.slice(0, 10) > today),
    toComplete: booked.filter((c) => c.trip_date && c.trip_date.slice(0, 10) <= today),
    done,
    toFinish,
  };
}

export type DeskQuoteInput = {
  channel: "whatsapp" | "email" | "website";
  /** Lead this quotation answers: it gets linked, so it leaves the "needs a price" list. */
  lead_id?: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  pickup: string;
  dropoff: string;
  trip_date: string;
  trip_time?: string | null;
  trip_type?: string | null;
  passengers?: number | null;
  luggage?: string | null;
  vehicle?: string | null;
  price: number;
  currency?: string | null;
  payment: "cash" | "bank";
  notes?: string | null;
  chat?: string | null;
  /** Expected driver / vendor cost (for the expected profit). */
  est_cost?: number | null;
  /** Payment / included / not included / terms printed on the PDF. Payment comes from `payment`. */
  template?: Partial<QuoteTemplate> | null;
};

const TRIP_TYPES = ["one_way", "round_trip", "airport_transfer", "hourly", "multi_day", "event"];
const VEHICLES = ["sedan", "suv", "van", "bus", "limousine"];

export async function createDeskQuote(i: DeskQuoteInput, actor: string): Promise<{ id: string; ref: string }> {
  const req = (v: unknown, label: string) => {
    const s = String(v ?? "").trim();
    if (!s) throw new Error(`${label} is required`);
    return s;
  };
  if (!Number.isFinite(i.price) || i.price <= 0) throw new Error("Price is required");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.trip_date ?? "")) throw new Error("Date is required");
  const email = i.customer_email?.trim() || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email address looks wrong");

  // The PDF reads "PAYMENT:" from luggage_notes to show bank details; everything else stays plain text.
  const luggage = joinNotes(i.luggage, { ...(i.template ?? {}), paymentMethod: i.payment === "bank" ? "Bank transfer" : "" });

  const { row, error } = await createManualQuotation({
    customer_name: req(i.customer_name, "Name"),
    customer_phone: req(i.customer_phone, "Phone"),
    customer_email: email,
    pickup_location: req(i.pickup, "Pickup"),
    drop_location: req(i.dropoff, "Drop-off"),
    trip_type: (TRIP_TYPES.includes(i.trip_type ?? "") ? i.trip_type : "one_way") as TripType,
    trip_date: i.trip_date,
    trip_time: i.trip_time || null,
    passengers_count: i.passengers && i.passengers > 0 ? Math.round(i.passengers) : null,
    luggage_notes: luggage,
    vehicle_type_requested: VEHICLES.includes(i.vehicle ?? "") ? i.vehicle : null,
    quoted_price: i.price,
    currency: (i.currency || "SAR").toUpperCase().slice(0, 3),
    source: i.channel as LeadSource,
  } as Parameters<typeof createManualQuotation>[0]);
  if (error || !row) throw new Error(error ?? "Could not create the quotation");

  const stamp = new Date().toISOString().slice(0, 10);
  const note = [
    `[${stamp}] Created in Ride Desk from ${i.channel === "email" ? "an email" : i.channel === "website" ? "a website enquiry" : "a WhatsApp chat"} by ${actor}. Payment: ${i.payment === "bank" ? "bank transfer" : "cash on pickup"}.`,
    i.notes?.trim() || null,
    i.chat?.trim() ? `--- Original ${i.channel === "email" ? "email" : "chat"} ---\n${i.chat.trim().slice(0, 6000)}` : null,
  ].filter(Boolean).join("\n");
  await prisma.$executeRawUnsafe(
    `UPDATE quotations SET admin_notes = $2, price_notes = $3, payment_method_used = NULL, est_driver_cost = $4::numeric WHERE id = $1::uuid`,
    row.id, note, i.payment === "bank" ? "Bank transfer" : "Cash on pickup to driver",
    i.est_cost != null && Number.isFinite(i.est_cost) && i.est_cost >= 0 ? i.est_cost : null,
  );
  await captureVersionSafe(row.id, "created", actor);
  if (i.lead_id && /^[0-9a-f-]{36}$/i.test(i.lead_id)) {
    await prisma.$executeRawUnsafe(
      `UPDATE lead_inbox SET quotation_id = $2::uuid, client_id = COALESCE((SELECT client_id FROM quotations WHERE id = $2::uuid), client_id),
              status = CASE WHEN status IN ('new','unreviewed','contacted','awaiting_info','follow_up') THEN 'quotation_in_prep' ELSE status END, updated_at = now()
        WHERE id = $1::uuid`, i.lead_id, row.id);
    await logLeadActivity(i.lead_id, "quotation_linked", `Quotation ${row.quote_reference} made in Ride Desk`, actor);
  }
  return { id: row.id, ref: row.quote_reference };
}

export type DeskAction = "confirm" | "cancel" | "lost" | "reopen";

export async function moveCard(id: string, action: DeskAction, actor: string, reason?: string | null): Promise<void> {
  const to = action === "confirm" ? "confirmed" : action === "reopen" ? "quoted" : "cancelled";
  const { error } = await updateQuotationStatus(id, to, actor);
  if (error) throw new Error(error);
  if (action === "confirm") {
    await prisma.$executeRawUnsafe(
      `UPDATE quotations SET confirmed_at = COALESCE(confirmed_at, now()),
              quote_stage = CASE WHEN quote_stage IN ('draft','ready','sent','follow_up','expired') THEN 'accepted' ELSE quote_stage END
        WHERE id = $1::uuid`, id);
  } else if (action === "cancel" || action === "lost") {
    const why = action === "lost" ? "Lost — customer did not book" : "Cancelled";
    await prisma.$executeRawUnsafe(
      `UPDATE quotations SET admin_notes = COALESCE(admin_notes,'') || $2,
              quote_stage = CASE WHEN $3 AND quote_stage IN ('draft','ready','sent','follow_up') THEN 'rejected' ELSE quote_stage END
        WHERE id = $1::uuid`,
      id, `\n[${new Date().toISOString().slice(0, 10)}] ${why}${reason?.trim() ? `: ${reason.trim().slice(0, 300)}` : ""} (Ride Desk, ${actor}). No email sent.`, action === "lost",
    );
  }
}

export type CompleteResult = { receipt: "sent" | "no_email" | "skipped" | "failed"; error?: string; recipient?: string; invited?: boolean };

/** `total` = everything the customer paid for this ride. Only the part not in the ledger yet is recorded
 *  (a deposit taken earlier is not counted twice, and the rest is not lost). Safe to run again after a failure. */
async function ensurePaid(id: string, total: number, method: string, actor: string) {
  if (!Number.isFinite(total) || total <= 0) throw new Error("Enter the amount the customer paid");
  const have = (await prisma.$queryRawUnsafe<{ sum: number }[]>(
    `SELECT COALESCE(SUM(amount),0)::float sum FROM payments WHERE quotation_id = $1::uuid AND voided_at IS NULL`, id))[0]?.sum ?? 0;
  const rest = Math.round((total - have) * 100) / 100;
  if (rest > 0) await recordPayment(id, { amount: rest, method: method.slice(0, 40) || "Cash", closes_balance: true, note: "Recorded when the ride was marked completed" }, actor);
}

async function emailReceipt(id: string): Promise<CompleteResult> {
  const em = await prisma.$queryRawUnsafe<{ e: string | null }[]>(`SELECT customer_email e FROM quotations WHERE id = $1::uuid`, id);
  if (!em[0]?.e) return { receipt: "no_email" };
  const r = await sendOpsEmail(id, "receipt");
  return r.ok ? { receipt: "sent", recipient: r.recipient, invited: r.invited } : { receipt: "failed", error: r.error };
}

/** Ride done: record what the customer actually paid, mark completed, then (optionally) email the receipt.
 *  The receipt email BCCs the Trustpilot invite address (lib/ops/comms.ts), which triggers the review invite. */
export async function completeRide(id: string, p: { amount: number; method: string; sendReceipt: boolean }, actor: string): Promise<CompleteResult> {
  await ensurePaid(id, p.amount, p.method, actor);
  const { error } = await updateQuotationStatus(id, "completed", actor);
  if (error) throw new Error(error);
  return p.sendReceipt ? emailReceipt(id) : { receipt: "skipped" };
}

/** Ride already marked completed, receipt still missing. */
export async function sendReceiptFor(id: string, p: { amount: number; method: string }, actor: string): Promise<CompleteResult> {
  const st = (await prisma.$queryRawUnsafe<{ s: string }[]>(`SELECT status::text s FROM quotations WHERE id = $1::uuid`, id))[0]?.s;
  if (st !== "completed") throw new Error("This ride is not marked completed yet");
  await ensurePaid(id, p.amount, p.method, actor);
  return emailReceipt(id);
}
