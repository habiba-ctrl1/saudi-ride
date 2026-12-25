// ONE daily owner email (08:00 Riyadh) replacing the old stream of URGENT / follow-up / to-do / reminder emails.
// Sections, in order:
//   1. Confirmed rides 3 days / 1 day / today away (only rides with status confirmed/assigned = PDF quotation sent + client said yes)
//   2. Rides whose date passed and were never marked completed
//   3. Priced but NOT confirmed — quotations (status 'quoted') + manual follow-ups, trip within 7 days: chase these
//   3b. Finished rides without a receipt, quotations whose PDF was never sent
//   4. Enquiries with a trip in the next 2 days and NO price on record: check whether a price was given
// Empty sections are omitted; if everything is empty no email is sent. Dedupe for section 1 lives in booking_events.
import { prisma } from "@/lib/prisma";
import { sendEmailStrict } from "@/lib/notifications";
import { waLink } from "@/lib/ops/wa-text";
import { findDueReminders, rideBlock } from "@/lib/ops/reminders";
import { getTodo } from "@/lib/ops/todo";

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const digits8 = `right(regexp_replace(COALESCE(%s,''),'\\D','','g'),8)`;

type Row = { id: string; ref: string; name: string | null; phone: string | null; pickup: string | null; dropoff: string | null; trip_date: string | null; trip_time: string | null; price: number | null; days_left: number | null; note: string | null };

async function pricedNotConfirmed(): Promise<Row[]> {
  const q = await prisma.$queryRawUnsafe<Row[]>(
    `SELECT q.id::text, q.quote_reference ref, q.customer_name name, q.customer_phone phone, q.pickup_location pickup, q.drop_location dropoff,
            q.trip_date::text, q.trip_time::text, q.quoted_price::float price, (q.trip_date - (now() AT TIME ZONE 'Asia/Riyadh')::date)::int days_left,
            'Quotation sent ' || to_char(COALESCE(q.sent_at, q.created_at) AT TIME ZONE 'Asia/Riyadh','DD Mon') note
       FROM quotations q
      WHERE NOT COALESCE(q.is_test,false) AND q.status = 'quoted' AND q.quoted_price IS NOT NULL
        AND q.trip_date BETWEEN (now() AT TIME ZONE 'Asia/Riyadh')::date AND (now() AT TIME ZONE 'Asia/Riyadh')::date + 7
      ORDER BY q.trip_date, q.trip_time NULLS LAST LIMIT 40`);
  const f = await prisma.$queryRawUnsafe<Row[]>(
    `SELECT f.id::text, 'FOLLOW-UP' ref, f.customer_name name, f.customer_phone phone, f.pickup, f.dropoff, f.trip_date::text, f.trip_time, f.quoted_price::float price,
            (f.trip_date - (now() AT TIME ZONE 'Asia/Riyadh')::date)::int days_left, 'Price sent ' || to_char(f.price_sent_at AT TIME ZONE 'Asia/Riyadh','DD Mon') note
       FROM quote_followups f
      WHERE f.status IN ('quoted','followed_up') AND f.trip_date BETWEEN (now() AT TIME ZONE 'Asia/Riyadh')::date AND (now() AT TIME ZONE 'Asia/Riyadh')::date + 7
        AND NOT EXISTS (SELECT 1 FROM quotations q WHERE NOT COALESCE(q.is_test,false) AND f.customer_phone IS NOT NULL AND ${digits8.replace("%s", "q.customer_phone")} = ${digits8.replace("%s", "f.customer_phone")})
      ORDER BY f.trip_date LIMIT 40`).catch(() => [] as Row[]);
  return [...q, ...f].sort((a, b) => (a.trip_date ?? "").localeCompare(b.trip_date ?? ""));
}

async function unpricedEnquiries(): Promise<Row[]> {
  return prisma.$queryRawUnsafe<Row[]>(
    `SELECT l.id::text, l.reference ref, l.customer_name name, l.customer_phone phone, l.pickup, l.dropoff, l.trip_date::text, l.trip_time, NULL::float price,
            (l.trip_date - (now() AT TIME ZONE 'Asia/Riyadh')::date)::int days_left, 'Received ' || to_char(l.received_at AT TIME ZONE 'Asia/Riyadh','DD Mon') note
       FROM lead_inbox l
      WHERE l.status = 'new' AND l.source <> 'website_booking' AND l.quotation_id IS NULL
        AND l.trip_date BETWEEN (now() AT TIME ZONE 'Asia/Riyadh')::date AND (now() AT TIME ZONE 'Asia/Riyadh')::date + 2
        AND l.received_at > now() - interval '14 days'
        AND NOT EXISTS (SELECT 1 FROM quotations q WHERE NOT COALESCE(q.is_test,false) AND (
              (l.customer_phone IS NOT NULL AND ${digits8.replace("%s", "q.customer_phone")} = ${digits8.replace("%s", "l.customer_phone")})
           OR (l.customer_email IS NOT NULL AND lower(q.customer_email) = lower(l.customer_email))))
        AND NOT EXISTS (SELECT 1 FROM quote_followups f WHERE l.customer_phone IS NOT NULL AND ${digits8.replace("%s", "f.customer_phone")} = ${digits8.replace("%s", "l.customer_phone")})
      ORDER BY l.trip_date, l.trip_time NULLS LAST LIMIT 30`);
}

/** The two "forgot to send it" lists: receipts of finished rides, and quotation PDFs of rides still ahead. */
async function notSentYet(kind: "receipt" | "pdf"): Promise<Row[]> {
  const cond = kind === "receipt"
    ? `q.status::text = 'completed' AND q.receipt_sent_at IS NULL AND q.trip_date >= (now() AT TIME ZONE 'Asia/Riyadh')::date - 14 AND COALESCE(q.actual_amount_paid, 1) > 0`
    : `q.status::text IN ('new','quoted','confirmed','assigned') AND q.quoted_price IS NOT NULL AND q.sent_at IS NULL AND q.trip_date >= (now() AT TIME ZONE 'Asia/Riyadh')::date`;
  return prisma.$queryRawUnsafe<Row[]>(
    `SELECT q.id::text, q.quote_reference ref, q.customer_name name, q.customer_phone phone, q.pickup_location pickup, q.drop_location dropoff, q.trip_date::text,
            q.trip_time::text, NULL::float price, (q.trip_date - (now() AT TIME ZONE 'Asia/Riyadh')::date)::int days_left,
            CASE WHEN NULLIF(trim(q.customer_email),'') IS NULL THEN 'No email saved' ELSE 'Ready to send' END note
       FROM quotations q WHERE NOT COALESCE(q.is_test,false) AND ${cond} ORDER BY q.trip_date LIMIT 30`);
}

function section(title: string, color: string, hint: string, rows: Row[], link: (r: Row) => string, waMsg: (r: Row) => string, site: string) {
  if (!rows.length) return "";
  const line = (r: Row) => {
    const when = r.days_left === 0 ? "TODAY" : r.days_left === 1 ? "TOMORROW" : `${r.trip_date}`;
    const wa = r.phone ? `<a href="${waLink(r.phone, waMsg(r))}" style="color:#0F7A37;font-weight:700">WhatsApp</a>` : "<i>no phone</i>";
    return `<div style="font-size:13px;padding:8px 0;border-top:1px solid #F3F4F6">
      <a href="${link(r)}" style="color:#0F7A37;font-weight:700;text-decoration:none">${esc(r.ref)}</a> · <b>${esc(r.name ?? "No name")}</b> · ${esc(r.phone ?? "")}<br>
      ${esc(r.pickup ?? "?")} → ${esc(r.dropoff ?? "?")}<br>
      <b>${esc(when)}${r.trip_time ? ` ${esc(r.trip_time.slice(0, 5))}` : ""}</b>${r.price != null ? ` · SAR ${r.price}` : ""} · <span style="color:#6B7280">${esc(r.note ?? "")}</span> &nbsp;${wa}</div>`;
  };
  return `<div style="margin:0 0 16px;border:1px solid #E5E7EB;border-left:4px solid ${color};border-radius:10px;background:#fff;padding:12px 16px">
    <div style="font-weight:800;font-size:15px;color:#111">${title} (${rows.length})</div>
    <div style="font-size:12px;color:#6B7280;margin:2px 0 6px">${hint}</div>${rows.map(line).join("")}</div>`;
}

export async function sendDailyBrief(): Promise<{ sent: boolean; confirmed: string[]; priced: number; completeCheck: number; unpriced: number; error?: string }> {
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://www.taxisaudiarabia.com";
  const to = process.env.ADMIN_EMAIL || "infotaxisaudiarabia@gmail.com";
  const [due, todo, priced, unpriced] = await Promise.all([findDueReminders(), getTodo(), pricedNotConfirmed(), unpricedEnquiries()]);
  const receipts = await notSentYet("receipt");
  const pdfs = await notSentYet("pdf");
  const toComplete = todo.toComplete;
  if (!due.length && !toComplete.length && !priced.length && !unpriced.length && !receipts.length && !pdfs.length) return { sent: false, confirmed: [], priced: 0, completeCheck: 0, unpriced: 0 };

  const noDriver = due.filter((r) => !r.driver).length;
  const confirmedHtml = due.length ? `<div style="margin:0 0 16px"><div style="font-weight:800;font-size:15px;margin:0 0 4px">Confirmed rides coming up (${due.length})</div>
    <div style="font-size:12px;color:#6B7280;margin:0 0 8px">Booking confirmed — 3 days / 1 day / today before pickup.${noDriver ? ` <b style="color:#B91C1C">${noDriver} still without a driver.</b>` : ""}</div>${due.map((r) => rideBlock(r, site)).join("")}</div>` : "";
  const completeHtml = toComplete.length ? `<div style="margin:0 0 16px;border:1px solid #E5E7EB;border-left:4px solid #E11D48;border-radius:10px;background:#fff;padding:12px 16px">
    <div style="font-weight:800;font-size:15px">Did these rides happen? (${toComplete.length})</div>
    <div style="font-size:12px;color:#6B7280;margin:2px 0 6px">Trip date passed — mark Completed or Cancelled in Ride Desk.</div>
    ${toComplete.map((r) => `<div style="font-size:13px;padding:4px 0;border-top:1px solid #F3F4F6"><a href="${site}/admin/quotations/${r.id}" style="color:#0F7A37;font-weight:700;text-decoration:none">${esc(r.ref)}</a> ${esc(r.name)} · ${esc(r.trip_date)}</div>`).join("")}</div>` : "";
  const pricedHtml = section("Price given — not confirmed yet", "#F59E0B", "Follow up with these. Trip within 7 days. Nothing is booked until the client says yes.", priced,
    (r) => (r.ref === "FOLLOW-UP" ? `${site}/admin/follow-ups` : `${site}/admin/quotations/${r.id}`),
    (r) => `Hello ${r.name ?? ""}, following up on your transfer ${r.pickup ?? ""} to ${r.dropoff ?? ""} on ${r.trip_date}${r.price != null ? ` (SAR ${r.price})` : ""}. Would you like us to confirm the booking?`, site);
  const unpricedHtml = section("Enquiry — no price on record", "#6B7280", "Trip in the next 2 days and no quotation exists. Check: did you give a price? If yes, create the quotation so it stops showing here.", unpriced,
    (r) => `${site}/admin/leads/${r.id}`,
    (r) => `Hello ${r.name ?? ""}, regarding your transfer ${r.pickup ?? ""} to ${r.dropoff ?? ""} on ${r.trip_date}. Do you still need it?`, site);

  const plain = (r: Row) => `Hello ${r.name ?? ""},`;
  const toDesk = () => `${site}/admin`;
  const receiptHtml = section("Ride done, receipt not sent", "#16A34A", "Open the CRM and press Send receipt. The client and Trustpilot get it.", receipts, toDesk, plain, site);
  const pdfHtml = section("PDF not sent", "#7C3AED", "The quotation is made but not marked as sent.", pdfs, toDesk, plain, site);

  const html = `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:640px;margin:auto;background:#F9FAFB;padding:18px">
    <div style="background:#16A34A;color:#FACC15;font-weight:800;font-size:18px;padding:12px 16px;border-radius:10px">TSA — Daily brief</div>
    <div style="padding:16px 0 0">${confirmedHtml}${completeHtml}${receiptHtml}${pdfHtml}${pricedHtml}${unpricedHtml}
    <p style="font-size:13px"><a href="${site}/admin/desk" style="color:#0F7A37;font-weight:700">Open Ride Desk</a></p></div></div>`;
  const parts = [due.length && `${due.length} confirmed`, priced.length && `${priced.length} to chase`, unpriced.length && `${unpriced.length} unpriced`, toComplete.length && `${toComplete.length} to close`, receipts.length && `${receipts.length} receipts`, pdfs.length && `${pdfs.length} PDFs`].filter(Boolean);
  const res = await sendEmailStrict(to, `${noDriver ? "⚠ " : ""}Daily brief: ${parts.join(" · ")}`, html);
  if (!res.ok) return { sent: false, confirmed: [], priced: priced.length, completeCheck: toComplete.length, unpriced: unpriced.length, error: res.error };
  for (const r of due) await prisma.$executeRawUnsafe(`INSERT INTO booking_events (quotation_id, kind, detail) VALUES ($1::uuid,$2,$3)`, r.id, r.kind, `Daily brief emailed to ${to}`);
  return { sent: true, confirmed: due.map((r) => `${r.quote_reference}:${r.kind}`), priced: priced.length, completeCheck: toComplete.length, unpriced: unpriced.length };
}
