// Deletes ONLY the rows created by scripts/test-stage1.ts (ids in exports/stage1-test-ids.json).
// Guard: every row must carry a "TEST Stage1" name (or the test e-mail domain) — otherwise nothing is deleted.
// Child rows (payments, assignments, booking_events, documents, versions, lead_activity, supplier_users) go by
// ON DELETE CASCADE. Finally the quote counter is set back to the highest reference still in use (never lower).
// Usage: npx tsx --env-file=.env.local scripts/test-stage1-cleanup.ts [--apply]
import { readFileSync } from "fs";
import { prisma } from "@/lib/prisma";

const ids: Record<string, string[]> = JSON.parse(readFileSync("exports/stage1-test-ids.json", "utf8"));
const apply = process.argv.includes("--apply");
const T = "TEST Stage1";

async function main() {
  const q = ids.quotations ?? [];
  const checks: [string, string, unknown[]][] = [
    ["quotations", `SELECT quote_reference AS ref, customer_name AS name FROM quotations WHERE id = ANY($1::uuid[])`, [q]],
    ["lead_inbox", `SELECT reference AS ref, customer_name AS name FROM lead_inbox WHERE id = ANY($1::uuid[]) OR external_key = ANY($2::text[]) OR quotation_id = ANY($3::uuid[])`,
      [ids.lead_inbox ?? [], [...(ids.bookings ?? []).map((x) => `booking:${x}`), ...(ids.leads ?? []).map((x) => `leads:${x}`), ...(ids.contact ?? []).map((x) => `contact:${x}`), ...q.map((x) => `quotation:${x}`), "stage1-test:urgent"], q]],
    ["Booking", `SELECT "bookingRef" AS ref, "customerName" AS name FROM "Booking" WHERE id = ANY($1::text[])`, [ids.bookings ?? []]],
    ["leads", `SELECT id AS ref, customer_name AS name FROM leads WHERE id = ANY($1::text[])`, [ids.leads ?? []]],
    ["contact_submissions", `SELECT id AS ref, name FROM contact_submissions WHERE id = ANY($1::text[])`, [ids.contact ?? []]],
    ["partners", `SELECT id::text AS ref, name FROM partners WHERE id = ANY($1::uuid[])`, [ids.partners ?? []]],
    ["supplier_users", `SELECT email AS ref, name FROM supplier_users WHERE id = ANY($1::uuid[]) OR partner_id = ANY($2::uuid[])`, [ids.supplier_users ?? [], ids.partners ?? []]],
  ];
  let bad = 0;
  for (const [table, sql, args] of checks) {
    const rows = await prisma.$queryRawUnsafe<{ ref: string; name: string | null }[]>(sql, ...args);
    for (const r of rows) {
      const ok = (r.name ?? "").startsWith(T);
      if (!ok) bad++;
      console.log(`${ok ? "will delete" : "REFUSE    "}  ${table}  ${r.ref}  ${r.name}`);
    }
  }
  if (bad) throw new Error(`${bad} row(s) are not test rows — nothing deleted`);
  if (!apply) { console.log("\nDry run. Re-run with --apply to delete."); return; }

  const leadKeys = checks[1][2];
  await prisma.$transaction([
    prisma.$executeRawUnsafe(`DELETE FROM lead_inbox WHERE id = ANY($1::uuid[]) OR external_key = ANY($2::text[]) OR quotation_id = ANY($3::uuid[])`, ...leadKeys),
    prisma.$executeRawUnsafe(`DELETE FROM audit_logs WHERE entity_type = 'quotations' AND entity_id = ANY($1::text[])`, q),
    prisma.$executeRawUnsafe(`DELETE FROM quotations WHERE id = ANY($1::uuid[])`, q),
    prisma.$executeRawUnsafe(`DELETE FROM "Booking" WHERE id = ANY($1::text[])`, ids.bookings ?? []),
    prisma.$executeRawUnsafe(`DELETE FROM leads WHERE id = ANY($1::text[])`, ids.leads ?? []),
    prisma.$executeRawUnsafe(`DELETE FROM contact_submissions WHERE id = ANY($1::text[])`, ids.contact ?? []),
    prisma.$executeRawUnsafe(`DELETE FROM partners WHERE id = ANY($1::uuid[])`, ids.partners ?? []),
    prisma.$executeRawUnsafe(
      `UPDATE quote_ref_counters c SET counter = m.mx
         FROM (SELECT max(substring(quote_reference from '^TSA-2026-(\\d+)$')::int) mx FROM quotations WHERE quote_reference ~ '^TSA-2026-\\d+$') m
        WHERE c.year = 2026 AND m.mx IS NOT NULL AND m.mx < c.counter`),
  ]);
  const left = await prisma.$queryRawUnsafe<{ n: number }[]>(
    `SELECT (SELECT count(*) FROM quotations WHERE customer_name LIKE 'TEST Stage1%') + (SELECT count(*) FROM lead_inbox WHERE customer_name LIKE 'TEST Stage1%')
          + (SELECT count(*) FROM partners WHERE name LIKE 'TEST Stage1%') + (SELECT count(*) FROM "Booking" WHERE "customerName" LIKE 'TEST Stage1%') AS n`);
  const ctr = await prisma.$queryRawUnsafe<{ counter: number }[]>(`SELECT counter FROM quote_ref_counters WHERE year = 2026`);
  console.log(`\nDeleted. Remaining TEST Stage1 rows: ${left[0].n}. Quote counter now ${ctr[0].counter}.`);
}
main().catch((e) => { console.error(e.message); process.exit(1); }).finally(() => prisma.$disconnect());
