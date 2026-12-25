// Reads the office Gmail inbox and puts customer enquiries into the Lead Inbox, so none is forgotten.
// Same Gmail account and app password that lib/notifications.ts already knows (GMAIL_USER / GMAIL_APP_PASSWORD), over IMAP.
// The mailbox is opened READ-ONLY: nothing is marked as read, moved, answered or deleted.
//   new sender            -> new lead (source "email"), details read by the same parser as the paste box
//   sender already a lead -> an "email_in" note on that lead, shown as "customer wrote again"
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { prisma } from "@/lib/prisma";
import { LEAD_REF_SQL } from "@/lib/ops/lead-ref";
import { logLeadActivity } from "@/lib/ops/leads";
import { normPhone } from "@/lib/ops/quotations";
import { parseEnquiry } from "@/lib/ops/parse-enquiry";
import { mailVerdict, stripQuoted } from "@/lib/ops/gmail-rules";

export type GmailSync = { ok: boolean; configured: boolean; checked: number; added: number; replies: number; error?: string; at: string };

const LOOKBACK_DAYS = 4;
const MIN_GAP_MS = 4 * 60 * 1000;
let last: GmailSync | null = null;
let lastRun = 0;
let running: Promise<GmailSync> | null = null;
const seen = new Set<string>(); // message ids already judged by this server process

export const gmailStatus = () => last;

/** Runs at most every few minutes; a second caller gets the run in progress or the last result. */
export function syncGmail(force = false): Promise<GmailSync> {
  if (running) return running;
  if (!force && last && Date.now() - lastRun < MIN_GAP_MS) return Promise.resolve(last);
  running = run().then((r) => { last = r; lastRun = Date.now(); return r; }).finally(() => { running = null; });
  return running;
}

async function run(): Promise<GmailSync> {
  const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD;
  const r: GmailSync = { ok: false, configured: !!(user && pass), checked: 0, added: 0, replies: 0, at: new Date().toISOString() };
  if (!user || !pass) return { ...r, error: "Gmail is not connected on the server (GMAIL_USER / GMAIL_APP_PASSWORD missing)" };
  const own = [user, process.env.ADMIN_EMAIL ?? "", process.env.EMAIL_FROM ?? "", process.env.TRUSTPILOT_INVITE_EMAIL ?? ""];
  const client = new ImapFlow({ host: "imap.gmail.com", port: 993, secure: true, auth: { user, pass }, logger: false, connectionTimeout: 15000, greetingTimeout: 10000, socketTimeout: 40000 });
  client.on("error", () => { /* the awaited call below reports it */ });
  try {
    await client.connect();
    const lock = await client.getMailboxLock("INBOX", { readOnly: true });
    try {
      const uids = (await client.search({ since: new Date(Date.now() - LOOKBACK_DAYS * 86400000) }, { uid: true })) || [];
      const heads: { uid: number; mid: string }[] = [];
      if (uids.length) {
        for await (const m of client.fetch(uids.slice(-200), { envelope: true, uid: true }, { uid: true })) {
          const mid = (m.envelope?.messageId ?? `uid-${m.uid}`).replace(/[<>]/g, "").slice(0, 300);
          if (!seen.has(mid)) heads.push({ uid: m.uid, mid });
        }
      }
      const known = heads.length ? new Set((await prisma.$queryRawUnsafe<{ k: string }[]>(
        `SELECT external_key k FROM lead_inbox WHERE external_key = ANY($1::text[])
         UNION SELECT 'gmail:' || (detail::jsonb->>'mid') FROM lead_activity WHERE kind = 'email_in' AND created_at > now() - interval '30 days'`,
        heads.map((h) => `gmail:${h.mid}`))).map((x) => x.k)) : new Set<string>();
      for (const h of heads) {
        if (known.has(`gmail:${h.mid}`)) { seen.add(h.mid); continue; }
        const msg = await client.fetchOne(String(h.uid), { source: { maxLength: 400_000 } }, { uid: true });
        if (!msg || !msg.source) continue;
        const mail = await simpleParser(msg.source, { skipImageLinks: true, skipTextToHtml: true });
        r.checked++;
        const from = mail.from?.value?.[0];
        const text = stripQuoted(mail.text ?? "");
        const subject = mail.subject ?? "";
        if (mailVerdict({ from: from?.address ?? "", subject, text, headers: mail.headers as Map<string, unknown> }, own) === "enquiry") {
          const kind = await save({ mid: h.mid, address: from!.address!.toLowerCase(), name: from!.name || null, subject, text, date: mail.date ?? new Date() });
          if (kind === "new") r.added++; else if (kind === "reply") r.replies++;
        }
        seen.add(h.mid);
      }
    } finally { lock.release(); }
    r.ok = true;
  } catch (e) {
    const err = e as { responseText?: string; authenticationFailed?: boolean; message?: string };
    r.error = err.authenticationFailed ? "Gmail refused the login. The app password may have expired: make a new one and update GMAIL_APP_PASSWORD." : err.responseText || err.message || "Could not read Gmail";
    console.error("gmail intake failed:", r.error);
  } finally {
    await client.logout().catch(() => client.close());
  }
  return r;
}

async function save(m: { mid: string; address: string; name: string | null; subject: string; text: string; date: Date }): Promise<"new" | "reply" | null> {
  const open = await prisma.$queryRawUnsafe<{ id: string }[]>(
    `SELECT id::text FROM lead_inbox WHERE lower(customer_email) = $1 AND status <> 'lost' AND received_at > now() - interval '45 days'
        AND (trip_date IS NULL OR trip_date >= (now() AT TIME ZONE 'Asia/Riyadh')::date) ORDER BY received_at DESC LIMIT 1`, m.address);
  if (open.length) {
    await logLeadActivity(open[0].id, "email_in", JSON.stringify({ mid: m.mid, subject: m.subject.slice(0, 200), snippet: m.text.slice(0, 600) }), "gmail");
    return "reply";
  }
  // A client with a live quotation or booking but no lead row (made on Ride Desk): open a linked lead so the email is seen.
  const booked = await prisma.$queryRawUnsafe<{ id: string }[]>(
    `INSERT INTO lead_inbox (reference, source, external_key, status, customer_name, customer_phone, customer_email, pickup, dropoff, trip_date, trip_time, passengers, quotation_id, client_id, received_at)
     SELECT ${LEAD_REF_SQL}, 'email', $2, 'quotation_sent', q.customer_name, q.customer_phone, q.customer_email, q.pickup_location, q.drop_location, q.trip_date, to_char(q.trip_time,'HH24:MI'), q.passengers_count, q.id, q.client_id, $3::timestamptz
       FROM quotations q WHERE lower(q.customer_email) = $1 AND NOT COALESCE(q.is_test,false) AND q.status::text IN ('new','quoted','confirmed','assigned')
        AND q.trip_date >= (now() AT TIME ZONE 'Asia/Riyadh')::date ORDER BY q.trip_date LIMIT 1
     ON CONFLICT (external_key) DO NOTHING RETURNING id::text`, m.address, `gmail:${m.mid}`, m.date.toISOString());
  if (booked.length) {
    await logLeadActivity(booked[0].id, "email_in", JSON.stringify({ mid: m.mid, subject: m.subject.slice(0, 200), snippet: m.text.slice(0, 600) }), "gmail");
    return "reply";
  }
  const b = parseEnquiry(`${m.subject}\n${m.text}`, m.date).bookings[0];
  const name = m.name && !m.name.includes("@") ? m.name : b?.customer_name ?? null;
  const missing = ([[name, "name"], [b?.customer_phone, "phone / WhatsApp"], [b?.pickup, "pickup"], [b?.dropoff, "drop-off"], [b?.trip_date, "date"], [b?.trip_time, "time"], [b?.passengers, "passengers"], [b?.vehicle, "vehicle"]] as [unknown, string][]).filter(([v]) => v == null).map(([, l]) => l);
  const rows = await prisma.$queryRawUnsafe<{ id: string }[]>(
    `INSERT INTO lead_inbox (reference, source, external_key, status, customer_name, customer_phone, customer_email, language, pickup, dropoff, trip_date, trip_time, trip_type,
                             passengers, luggage, vehicle, budget_text, preferences, notes, raw_text, missing, received_at)
     VALUES (${LEAD_REF_SQL},'email',$1,'new',$2,$3,$4,$5,$6,$7,$8::date,$9,$10,$11::int,$12,$13,$14,$15,$16,$17,$18::text[],$19::timestamptz)
     ON CONFLICT (external_key) DO NOTHING RETURNING id::text`,
    `gmail:${m.mid}`, name, b?.customer_phone ? normPhone(b.customer_phone) : null, m.address, b?.language ?? null, b?.pickup ?? null, b?.dropoff ?? null,
    b?.trip_date ?? null, b?.trip_time ?? null, b?.trip_type ?? null, b?.passengers ?? null, b?.luggage ?? null, b?.vehicle ?? null, b?.budget_text ?? null,
    b?.preferences ?? null, `Email subject: ${m.subject.slice(0, 200)}`, m.text.slice(0, 5000), missing, m.date.toISOString());
  if (!rows.length) return null;
  await logLeadActivity(rows[0].id, "captured", "Read from the Gmail inbox", "gmail");
  return "new";
}
