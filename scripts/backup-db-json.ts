// Read-only full backup: every table in schema public -> exports/backup-<date>/<table>.json
// plus columns.json (column definitions) and manifest.json (row counts).
// Usage: npx tsx --env-file=.env.local scripts/backup-db-json.ts
// @ts-expect-error -- pg ships no bundled types here; script-only use
import { Client } from "pg";
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";

async function connect(): Promise<Client> {
  const url = (process.env.DIRECT_URL || process.env.DATABASE_URL || "").split("?")[0];
  for (let i = 1; i <= 5; i++) {
    const c = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
    try { await c.connect(); return c; } catch (e) {
      console.log(`connect attempt ${i} failed: ${(e as Error).message}`);
      await new Promise((r) => setTimeout(r, 2000 * i));
    }
  }
  throw new Error("could not connect");
}

async function main() {
  const day = new Date().toISOString().slice(0, 10);
  const dir = join(process.cwd(), "exports", `backup-${day}`);
  mkdirSync(dir, { recursive: true });
  const c = await connect();
  const tables = (await c.query(
    `SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY 1`
  )).rows.map((r: { table_name: string }) => r.table_name);
  const cols = (await c.query(
    `SELECT table_name, column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name, ordinal_position`
  )).rows;
  writeFileSync(join(dir, "columns.json"), JSON.stringify(cols, null, 1));
  const manifest: Record<string, number> = {};
  for (const t of tables) {
    const rows = (await c.query(`SELECT * FROM public."${t}"`)).rows;
    writeFileSync(join(dir, `${t}.json`), JSON.stringify(rows, null, 1));
    manifest[t] = rows.length;
  }
  writeFileSync(join(dir, "manifest.json"), JSON.stringify({ at: new Date().toISOString(), tables: manifest }, null, 1));
  await c.end();
  console.log(`backup ok -> ${dir}`);
  console.log(JSON.stringify(manifest));
}
main().catch((e) => { console.error(e); process.exit(1); });
