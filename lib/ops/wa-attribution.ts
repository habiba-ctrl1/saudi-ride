// WhatsApp click attribution (table wa_clicks, migration 0035). Server-only.
// A click = a visitor opened WhatsApp from a page. The owner (later: the Cloud API webhook) marks
// what happened with that ref: chatted -> quoted -> won / lost. The per-page report is what SEO uses.
import { prisma } from "@/lib/prisma";
import { WA_REF_RE } from "@/lib/wa-ref";

export const WA_OUTCOMES = ["chatted", "quoted", "won", "lost"] as const;
export type WaOutcome = (typeof WA_OUTCOMES)[number];

export type WaClick = {
  ref: string;
  path: string | null;
  landing_path: string | null;
  referrer_host: string | null;
  cta: string | null;
  locale: string | null;
  utm_source: string | null;
  utm_campaign: string | null;
  outcome: WaOutcome | null;
  quote_ref: string | null;
  outcome_note: string | null;
  created_at: string;
};

export type WaPageRow = { landing_path: string; clicks: number; chatted: number; quoted: number; won: number; lost: number };

const COLS = `ref, path, landing_path, referrer_host, cta, locale, utm_source, utm_campaign, outcome, quote_ref, outcome_note, created_at::text`;

export async function listWaClicks(days: number, q?: string): Promise<WaClick[]> {
  const term = (q ?? "").trim();
  if (term) {
    return prisma.$queryRawUnsafe<WaClick[]>(
      `SELECT ${COLS} FROM wa_clicks
        WHERE ref ILIKE $1 OR path ILIKE $1 OR landing_path ILIKE $1 OR quote_ref ILIKE $1
        ORDER BY created_at DESC LIMIT 200`,
      `%${term}%`,
    );
  }
  return prisma.$queryRawUnsafe<WaClick[]>(
    `SELECT ${COLS} FROM wa_clicks WHERE created_at > now() - ($1::int * interval '1 day') ORDER BY created_at DESC LIMIT 300`,
    days,
  );
}

/** Grouped by LANDING page — the page Google/ChatGPT sent them to, which is what SEO work targets.
 *  "chatted" counts every ref that got any outcome (a quote or a result implies a chat). */
export async function waReportByLanding(days: number): Promise<WaPageRow[]> {
  return prisma.$queryRawUnsafe<WaPageRow[]>(
    `SELECT COALESCE(landing_path, path, '(unknown)') AS landing_path,
            count(*)::int AS clicks,
            count(*) FILTER (WHERE outcome IS NOT NULL)::int AS chatted,
            count(*) FILTER (WHERE outcome IN ('quoted','won','lost'))::int AS quoted,
            count(*) FILTER (WHERE outcome = 'won')::int AS won,
            count(*) FILTER (WHERE outcome = 'lost')::int AS lost
       FROM wa_clicks
      WHERE created_at > now() - ($1::int * interval '1 day')
      GROUP BY 1 ORDER BY won DESC, clicks DESC LIMIT 100`,
    days,
  );
}

export async function setWaOutcome(ref: string, b: Record<string, unknown>): Promise<void> {
  if (!WA_REF_RE.test(ref)) throw new Error("Invalid reference");
  const outcome = b.outcome === null || b.outcome === "" ? null : String(b.outcome);
  if (outcome !== null && !(WA_OUTCOMES as readonly string[]).includes(outcome)) throw new Error("Invalid outcome");
  const quoteRef = typeof b.quote_ref === "string" ? b.quote_ref.trim().slice(0, 40) || null : null;
  const note = typeof b.outcome_note === "string" ? b.outcome_note.trim().slice(0, 300) || null : null;
  const n = await prisma.$executeRawUnsafe(
    `UPDATE wa_clicks SET outcome = $2, quote_ref = $3, outcome_note = $4,
            outcome_at = CASE WHEN $2::text IS NULL THEN NULL ELSE now() END
      WHERE ref = $1`,
    ref, outcome, quoteRef, note,
  );
  if (n === 0) throw new Error("Reference not found");
}
