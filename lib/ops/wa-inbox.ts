// WhatsApp Cloud API (coexistence) intake. Server-only. Tables: wa_webhook_events, wa_messages (0036).
// Handles Meta-format webhook bodies (BSPs such as 360dialog forward the same shape):
//   field "messages"           -> value.messages[]        customer -> us        (direction 'in')
//   field "smb_message_echoes" -> value.message_echoes[]  our Business-app reply (direction 'out')
//   field "history"            -> value.history[].threads[].messages[]  past chats at onboarding
// A message carrying "Ref: W-XXXXX" marks that website click as 'chatted' (never overrides an outcome).
// Nothing here ever SENDS a message.
import { prisma } from "@/lib/prisma";
import { WA_REF_RE } from "@/lib/wa-ref";

type Json = Record<string, unknown>;
type Msg = { id?: string; from?: string; to?: string; timestamp?: string; type?: string } & Json;

const digits = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const arr = (v: unknown): Json[] => (Array.isArray(v) ? (v as Json[]) : []);

/** Readable text for any message type; non-text types become "[image]", "[location]" etc. */
export function messageText(m: Msg): string {
  const t = String(m.type ?? "");
  const part = (m[t] ?? {}) as Json;
  const text =
    (part.body as string) ??
    (part.caption as string) ??
    ((part.button_reply as Json)?.title as string) ??
    ((part.list_reply as Json)?.title as string) ??
    (part.text as string) ??
    (t === "location" ? `[location] ${part.name ?? ""} ${part.address ?? ""} ${part.latitude ?? ""},${part.longitude ?? ""}`.trim() : null);
  return (text ?? `[${t || "message"}]`).slice(0, 4000);
}

type Row = { id: string; phone: string; name: string | null; dir: "in" | "out"; source: "live" | "echo" | "history"; type: string; body: string; at: Date };

function toRow(m: Msg, dir: "in" | "out", source: Row["source"], names: Map<string, string>): Row | null {
  const phone = digits(dir === "in" ? m.from : m.to);
  if (!m.id || !phone) return null;
  const ts = Number(m.timestamp);
  return {
    id: String(m.id).slice(0, 200),
    phone,
    name: names.get(phone) ?? null,
    dir,
    source,
    type: String(m.type ?? "").slice(0, 40),
    body: messageText(m),
    at: Number.isFinite(ts) && ts > 0 ? new Date(ts * 1000) : new Date(),
  };
}

/** Extracts message rows from one webhook body. Pure — exported for tests. */
export function extractRows(body: Json): { rows: Row[]; fields: string[] } {
  const rows: Row[] = [];
  const fields: string[] = [];
  for (const entry of arr(body.entry)) {
    for (const change of arr(entry.changes)) {
      const field = String(change.field ?? "");
      fields.push(field);
      const value = (change.value ?? {}) as Json;
      const business = digits(((value.metadata ?? {}) as Json).display_phone_number);
      const names = new Map<string, string>();
      for (const c of arr(value.contacts)) {
        const n = ((c.profile ?? {}) as Json).name;
        if (c.wa_id && n) names.set(digits(c.wa_id), String(n).slice(0, 120));
      }
      if (field === "messages") {
        for (const m of arr(value.messages)) { const r = toRow(m as Msg, "in", "live", names); if (r) rows.push(r); }
      } else if (field === "smb_message_echoes") {
        for (const m of arr(value.message_echoes)) { const r = toRow(m as Msg, "out", "echo", names); if (r) rows.push(r); }
      } else if (field === "history") {
        for (const h of arr(value.history)) {
          for (const th of arr(h.threads)) {
            for (const m of arr(th.messages)) {
              const msg = m as Msg;
              const out = business ? digits(msg.from) === business : digits(msg.from) !== digits(th.id);
              const withTo: Msg = out ? { ...msg, to: msg.to ?? String(th.id ?? "") } : msg;
              const r = toRow(withTo, out ? "out" : "in", "history", names);
              if (r) rows.push(r);
            }
          }
        }
      }
    }
  }
  return { rows, fields };
}

/** Stores the raw body, then every message (idempotent on wa_message_id). Returns rows stored. */
export async function ingestWebhook(body: Json): Promise<number> {
  const { rows, fields } = extractRows(body);
  const evt = await prisma.$queryRawUnsafe<{ id: bigint }[]>(
    `INSERT INTO wa_webhook_events (field, payload) VALUES ($1, $2::jsonb) RETURNING id`,
    fields.join(",").slice(0, 200) || null, JSON.stringify(body),
  );
  let stored = 0;
  try {
    for (const r of rows) {
      const ref = r.body.toUpperCase().match(WA_REF_RE)?.[0] ?? null;
      stored += await prisma.$executeRawUnsafe(
        `INSERT INTO wa_messages (wa_message_id, customer_phone, customer_name, direction, source, msg_type, body, ref, sent_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (wa_message_id) DO NOTHING`,
        r.id, r.phone, r.name, r.dir, r.source, r.type, r.body, ref, r.at,
      );
      if (r.name) {
        await prisma.$executeRawUnsafe(`UPDATE wa_messages SET customer_name = $2 WHERE customer_phone = $1 AND customer_name IS NULL`, r.phone, r.name);
      }
      if (ref && r.dir === "in") {
        await prisma.$executeRawUnsafe(
          `UPDATE wa_clicks SET customer_phone = COALESCE(customer_phone, $2),
                  outcome = COALESCE(outcome, 'chatted'), outcome_at = COALESCE(outcome_at, now())
            WHERE ref = $1`,
          ref, r.phone,
        );
      }
    }
  } catch (e) {
    await prisma.$executeRawUnsafe(`UPDATE wa_webhook_events SET error = $2 WHERE id = $1`, evt[0]?.id, String(e).slice(0, 500));
    throw e;
  }
  return stored;
}

// ---- Admin reads ----------------------------------------------------------------------------

export type WaThread = {
  customer_phone: string; customer_name: string | null; messages: number; last_at: string; last_body: string | null;
  last_dir: "in" | "out"; ref: string | null; landing_path: string | null; outcome: string | null;
};

export async function listThreads(q?: string): Promise<WaThread[]> {
  const term = (q ?? "").trim();
  return prisma.$queryRawUnsafe<WaThread[]>(
    `WITH t AS (
       SELECT customer_phone, max(customer_name) AS customer_name, count(*)::int AS messages, max(sent_at) AS last_at,
              (array_agg(ref ORDER BY sent_at) FILTER (WHERE ref IS NOT NULL))[1] AS ref
         FROM wa_messages GROUP BY customer_phone)
     SELECT t.customer_phone, t.customer_name, t.messages, t.last_at::text, l.body AS last_body, l.direction AS last_dir,
            t.ref, c.landing_path, c.outcome
       FROM t
       JOIN LATERAL (SELECT body, direction FROM wa_messages m WHERE m.customer_phone = t.customer_phone ORDER BY sent_at DESC LIMIT 1) l ON true
       LEFT JOIN wa_clicks c ON c.ref = t.ref
      WHERE $1 = '' OR t.customer_phone LIKE '%' || $1 || '%' OR t.customer_name ILIKE '%' || $1 || '%' OR t.ref ILIKE '%' || $1 || '%'
         OR EXISTS (SELECT 1 FROM wa_messages x WHERE x.customer_phone = t.customer_phone AND x.body ILIKE '%' || $1 || '%')
      ORDER BY t.last_at DESC LIMIT 200`,
    term,
  );
}

export type WaMessage = { direction: "in" | "out"; source: string; msg_type: string | null; body: string | null; ref: string | null; sent_at: string };

export async function getThread(phone: string): Promise<{ name: string | null; messages: WaMessage[] }> {
  const p = digits(phone);
  const messages = await prisma.$queryRawUnsafe<WaMessage[]>(
    `SELECT direction, source, msg_type, body, ref, sent_at::text FROM wa_messages WHERE customer_phone = $1 ORDER BY sent_at ASC LIMIT 2000`, p,
  );
  const n = await prisma.$queryRawUnsafe<{ name: string | null }[]>(
    `SELECT max(customer_name) AS name FROM wa_messages WHERE customer_phone = $1`, p,
  );
  return { name: n[0]?.name ?? null, messages };
}
