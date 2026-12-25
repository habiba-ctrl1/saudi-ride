import { prisma } from "@/lib/prisma";
import { LEAD_REF_SQL } from "@/lib/ops/lead-ref";
import { recordNotificationFailure } from "@/lib/notifications";

// Submit-time capture into the central Lead Inbox (Stage 1, 2026-11-22).
// Every public inquiry endpoint calls this AFTER its own record is safely saved, so the
// original tables/flows keep working exactly as before. Rules:
//  - never throws (a capture failure must never fail the customer's request) — failures go
//    to notification_failures and the page-load sync in syncWebsiteLeads() picks the row up;
//  - idempotent on external_key ("quotation:<id>", "booking:<id>", "leads:<id>", "contact:<id>"),
//    the same keys the sync uses, so a lead can never be inserted twice;
//  - flags (never merges/deletes) an earlier lead with the same phone or email from the last
//    60 days via possible_duplicate_of.

export type CaptureSource = "website_form" | "website_quote" | "contact_form" | "website_request" | "website_booking";

export type CaptureInput = {
  source: CaptureSource;
  externalKey: string;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  pickup?: string | null;
  dropoff?: string | null;
  tripDate?: string | null; // YYYY-MM-DD (anything else is ignored)
  tripTime?: string | null;
  tripType?: string | null;
  passengers?: number | string | null;
  luggage?: string | null;
  vehicle?: string | null;
  language?: string | null;
  priorQuoteText?: string | null;
  notes?: string | null;
  rawText?: string | null;
  quotationId?: string | null;
  receivedAt?: Date | null;
};

const clean = (v: unknown, n = 500): string | null => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s ? s.slice(0, n) : null;
};

export async function captureLead(input: CaptureInput): Promise<{ id: string | null; duplicateOf: string | null; created: boolean }> {
  try {
    const name = clean(input.name, 200);
    const phone = clean(input.phone, 40);
    const email = clean(input.email, 200)?.toLowerCase() ?? null;
    const pickup = clean(input.pickup);
    const dropoff = clean(input.dropoff);
    const tripDate = input.tripDate && /^\d{4}-\d{2}-\d{2}/.test(input.tripDate) ? input.tripDate.slice(0, 10) : null;
    const pax = Number(input.passengers);
    const missing = [
      !name && "name",
      !phone && "phone / WhatsApp",
      !pickup && "pickup",
      !dropoff && "drop-off",
      !tripDate && "date",
    ].filter(Boolean) as string[];

    const rows = await prisma.$queryRawUnsafe<{ id: string }[]>(
      `INSERT INTO lead_inbox (reference, source, external_key, status, customer_name, customer_phone, customer_email, pickup, dropoff,
                               trip_date, trip_time, trip_type, passengers, luggage, vehicle, language, prior_quote_text,
                               notes, raw_text, quotation_id, missing, received_at)
       VALUES (${LEAD_REF_SQL}, $1, $2, 'new', $3, $4, $5, $6, $7, $8::date, $9, $10, $11::int, $12, $13, $14, $15, $16, $17, $18::uuid, $19::text[], COALESCE($20::timestamptz, now()))
       ON CONFLICT (external_key) DO NOTHING
       RETURNING id::text`,
      input.source, input.externalKey, name, phone, email, pickup, dropoff,
      tripDate, clean(input.tripTime, 40), clean(input.tripType, 40),
      Number.isFinite(pax) && pax >= 1 && pax < 1000 ? Math.floor(pax) : null,
      clean(input.luggage, 200), clean(input.vehicle, 80), clean(input.language, 8), clean(input.priorQuoteText, 300),
      clean(input.notes, 2000), clean(input.rawText, 5000), input.quotationId ?? null, missing,
      input.receivedAt ? input.receivedAt.toISOString() : null,
    );
    if (!rows.length) { // already captured
      const old = await prisma.$queryRawUnsafe<{ id: string }[]>(`SELECT id::text FROM lead_inbox WHERE external_key = $1`, input.externalKey);
      return { id: old[0]?.id ?? null, duplicateOf: null, created: false };
    }

    const id = rows[0].id;
    let duplicateOf: string | null = null;
    const phoneKey = phone ? phone.replace(/\D/g, "").slice(-9) : "";
    if (phoneKey.length >= 7 || email) {
      const dup = await prisma.$queryRawUnsafe<{ id: string; reference: string }[]>(
        `SELECT id::text, reference FROM lead_inbox
          WHERE id <> $1::uuid AND received_at > now() - interval '60 days'
            AND ( ($2 <> '' AND right(regexp_replace(COALESCE(customer_phone,''), '\\D', '', 'g'), 9) = $2)
               OR ($3::text IS NOT NULL AND lower(customer_email) = $3) )
          ORDER BY received_at DESC LIMIT 1`,
        id, phoneKey.length >= 7 ? phoneKey : "", email,
      );
      if (dup.length) {
        duplicateOf = dup[0].id;
        await prisma.$executeRawUnsafe(`UPDATE lead_inbox SET possible_duplicate_of = $2::uuid WHERE id = $1::uuid`, id, duplicateOf);
      }
    }
    await prisma.$executeRawUnsafe(
      `INSERT INTO lead_activity (lead_id, kind, detail, actor) VALUES ($1::uuid, 'captured', $2, 'website')`,
      id, `Captured at submission from ${input.source} (${input.externalKey})${duplicateOf ? " — possible duplicate of an earlier lead" : ""}`,
    );
    return { id, duplicateOf, created: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("captureLead failed:", msg);
    await recordNotificationFailure({ channel: "lead_capture", bookingRef: input.externalKey, error: msg }).catch(() => {});
    return { id: null, duplicateOf: null, created: false };
  }
}
