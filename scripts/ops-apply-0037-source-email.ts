/** Apply 0037 (source email). Additive + idempotent. Run: npx tsx --env-file=.env.local scripts/ops-apply-0037-source-email.ts */
import { prisma } from "../lib/prisma";
import { readFileSync } from "node:fs";
import { join } from "node:path";

async function main() {
  const sql = readFileSync(join(process.cwd(), "supabase/migrations/0037_source_email.sql"), "utf8");
  for (const s of sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(/;\s*\n/).map((x) => x.trim()).filter(Boolean)) await prisma.$executeRawUnsafe(s);
  console.log("RES 0037 applied", JSON.stringify(await prisma.$queryRawUnsafe(`SELECT enum_range(NULL::lead_source)::text r`)));
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
