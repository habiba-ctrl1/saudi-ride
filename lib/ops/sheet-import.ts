// Driver sheet import: rows copied from a driver's Google/Excel sheet (e.g. Asim's "client quotes" sheet) are matched
// against the CRM BEFORE anything is written. Preview is read-only; Apply only touches the rows the admin ticked.
// Matching key = last 8 digits of the client's phone (same rule the CRM uses elsewhere), then route + date + price
// decide WHICH ride of that client it is. A client that already exists is never created twice.
// Money rules (owner's sheet): Amount = what the client pays (VAT shown separately, never part of profit),
// Driver Price = what the driver keeps, Profit = Amount − Driver Price. "Profit received?" is NOT written per ride:
// money the driver hands over is recorded once, as a partner settlement, only when the admin enters the amount.
import { prisma } from "@/lib/prisma";
import { createOpsQuotation } from "@/lib/ops/quotations";
import { recordPayment } from "@/lib/ops/payments";
import { logEvent } from "@/lib/ops/events";
import { updateQuotationStatus } from "@/lib/supabase/quotations";
import { checkAssignment, recordAssignment, type ProposedAssignment } from "@/lib/ops/assignments";

export type SheetRow = {
  line: number; // unique id of the row in this import
  tab: string | null; // sheet tab it came from, when a whole file was uploaded
  sheetRow: number; // row number inside that tab (or pasted text)
  no: string | null;
  dateLabel: string;
  dateFrom: string | null; // YYYY-MM-DD
  dateTo: string | null;
  route: string;
  pickup: string;
  dropoff: string;
  phone: string;
  phoneKey: string; // last 8 digits
  amount: number | null;
  vat: boolean;
  notes: string;
  profitReceived: boolean | null;
  profit: number | null;
  driverPrice: number | null;
  problems: string[];
};

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const pad = (n: number) => String(n).padStart(2, "0");
const digits = (s: string) => s.replace(/\D/g, "");
const money = (s: string | undefined): number | null => {
  if (!s) return null;
  const m = s.replace(/,/g, "").match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
};

/** '11 Oct', '12–15 Oct', '20-31 Oct', 'Oct 11', '2026-10-11', '11/10/2026' → [from, to]. Year: the latest one that is not > 60 days ahead. */
export function parseDateLabel(raw: string, today = new Date()): [string | null, string | null] {
  const s = raw.trim().toLowerCase().replace(/[–—]/g, "-");
  // Real date cells come out of an .xlsx file as Excel serial numbers (days since 1899-12-30).
  if (/^\d{5}(\.\d+)?$/.test(s) && +s > 30000 && +s < 70000) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5).toISOString().slice(0, 10);
    return [d, d];
  }
  const iso = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) { const d = `${iso[1]}-${pad(+iso[2])}-${pad(+iso[3])}`; return [d, d]; }
  const dmy = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})$/);
  if (dmy) { const y = dmy[3].length === 2 ? 2000 + +dmy[3] : +dmy[3]; const d = `${y}-${pad(+dmy[2])}-${pad(+dmy[1])}`; return [d, d]; }
  const mon = Object.keys(MONTHS).find((k) => new RegExp(`\\b${k}`).test(s));
  if (!mon) return [null, null];
  const m = MONTHS[mon];
  const nums = (s.match(/\d{1,2}(?!\d)/g) ?? []).map(Number).filter((n) => n >= 1 && n <= 31);
  if (!nums.length) return [null, null];
  // The year that puts the date closest to today, but never more than 60 days ahead.
  const yearFor = (mm: number, dd: number) => {
    const y0 = today.getUTCFullYear();
    const ok = [y0 + 1, y0, y0 - 1].filter((y) => Date.UTC(y, mm - 1, dd) - today.getTime() <= 60 * 864e5);
    return ok.sort((a, b) => Math.abs(Date.UTC(a, mm - 1, dd) - today.getTime()) - Math.abs(Date.UTC(b, mm - 1, dd) - today.getTime()))[0] ?? y0;
  };
  const a = nums[0], b = nums.length > 1 && /\d\s*-\s*\d/.test(s) ? nums[1] : nums[0];
  const y = yearFor(m, a);
  return [`${y}-${pad(m)}-${pad(a)}`, `${y}-${pad(m)}-${pad(Math.max(a, b))}`];
}

function splitRoute(route: string): [string, string] {
  const parts = route.split(/\s*(?:→|->|➡|>|\bto\b)\s*/i).map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) return [parts[0], parts.slice(1).join(" → ")];
  return [route.trim(), ""];
}

const HEADER_HINTS: Record<string, RegExp> = {
  no: /^#|^no\.?$|^sr/i,
  date: /date/i,
  route: /route/i,
  phone: /number|phone|whatsapp|mobile|contact/i,
  amount: /amount|quoted|price.*client|fare/i,
  vat: /^vat/i,
  notes: /note|check|remark/i,
  received: /received/i,
  profit: /profit amount|^profit$/i,
  currency: /currency/i,
  driver: /driver/i,
};
const DEFAULT_ORDER = ["no", "date", "route", "phone", "amount", "vat", "notes", "received", "profit", "currency", "driver"];

/** Parse rows copied from Google Sheets / Excel (tab-separated). A header row, if present, sets the column order. */
export function parseSheet(text: string, today = new Date(), tab: string | null = null, firstLine = 1): SheetRow[] {
  const lines = text.replace(/\r/g, "").split("\n");
  let order = DEFAULT_ORDER;
  const out: SheetRow[] = [];
  lines.forEach((raw, i) => {
    if (!raw.trim()) return;
    const cells = raw.split("\t").map((c) => c.trim());
    if (cells.some((c) => /route/i.test(c)) && cells.some((c) => /date/i.test(c))) {
      const used = new Set<string>();
      order = cells.map((c) => {
        const key = Object.keys(HEADER_HINTS).find((k) => !used.has(k) && HEADER_HINTS[k].test(c)) ?? `x${Math.random()}`;
        used.add(key);
        return key;
      });
      return;
    }
    const get = (k: string) => { const idx = order.indexOf(k); return idx >= 0 ? cells[idx] ?? "" : ""; };
    const route = get("route");
    let phoneRaw = get("phone");
    if (/^\d+(\.\d+)?e\+\d+$/i.test(phoneRaw)) phoneRaw = Number(phoneRaw).toFixed(0); // number cell in .xlsx
    if (!route || digits(phoneRaw).length < 6) return; // totals / summary / blank rows
    const [dateFrom, dateTo] = parseDateLabel(get("date"), today);
    const [pickup, dropoff] = splitRoute(route);
    const rec = get("received").toLowerCase();
    const row: SheetRow = {
      line: firstLine + i,
      tab,
      sheetRow: i + 1,
      no: get("no") || null,
      dateLabel: get("date"),
      dateFrom, dateTo,
      route, pickup, dropoff,
      phone: phoneRaw,
      phoneKey: digits(phoneRaw).slice(-8),
      amount: money(get("amount")),
      vat: /vat|^true$|^yes$|^y$|15/i.test(get("vat").trim()) || /\+\s*vat/i.test(get("amount")),
      notes: get("notes"),
      profitReceived: rec.startsWith("y") ? true : rec.startsWith("n") ? false : null,
      profit: money(get("profit")),
      driverPrice: money(get("driver")),
      problems: [],
    };
    if (!dateFrom) row.problems.push("Date not readable");
    if (!dropoff) row.problems.push("Route needs a pickup and a drop-off");
    if (row.amount == null) row.problems.push("No amount");
    if (row.driverPrice == null) row.problems.push("No driver price");
    if (row.amount != null && row.driverPrice != null && row.profit != null && Math.abs(row.amount - row.driverPrice - row.profit) > 0.5)
      row.problems.push(`Profit in sheet (${row.profit}) is not amount − driver price (${row.amount - row.driverPrice})`);
    if (digits(phoneRaw).length < 9) row.problems.push("Phone number looks short");
    out.push(row);
  });
  return out;
}

export const rowLabel = (r: Pick<SheetRow, "tab" | "sheetRow">) => `${r.tab ? `${r.tab} ` : ""}row ${r.sheetRow}`;

// ---------- matching ----------

const CITY_ALIASES: Record<string, string> = { qatar: "doha", "abu dhabi": "abudhabi", "al ahsa": "alahsa", alahsa: "alahsa", hofuf: "alahsa", riyad: "riyadh", kafd: "riyadh", damman: "dammam", khobar: "dammam", "al khobar": "dammam", manama: "bahrain", jedda: "jeddah", makkah: "makkah", mecca: "makkah", madinah: "madinah", medina: "madinah" };
const KNOWN = ["riyadh", "doha", "dubai", "abudhabi", "bahrain", "dammam", "alahsa", "jeddah", "makkah", "madinah", "kuwait", "muscat", "sharjah", "taif", "tabuk", "abha", "qassim", "jubail", "khafji"];
function cityOf(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let c = raw.toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  for (const [k, v] of Object.entries(CITY_ALIASES)) if (c.includes(k)) c = c.replace(k, v);
  const flat = c.replace(/\s+/g, "");
  return KNOWN.find((k) => flat.includes(k)) ?? (flat || null);
}

export type Candidate = {
  id: string; ref: string; name: string | null; phone: string | null; pickup: string | null; dropoff: string | null;
  trip_date: string | null; price: number | null; status: string; partner_id: string | null; driver_name: string | null;
  driver_cost: number | null; paid: number; is_complete_name: boolean;
};

export type RowPlan = {
  row: SheetRow;
  kind: "update" | "create" | "choose" | "done" | "problem";
  target: Candidate | null;
  others: Candidate[]; // other rides of the same client (for "choose" or info)
  leadRef: string | null; // a Lead Inbox enquiry with this number, if any
  clientName: string | null; // existing client name for a "create" row
  changes: string[]; // what Apply will do, in plain words
  warnings: string[];
};

function score(row: SheetRow, c: Candidate): number {
  let s = 0;
  const rp = cityOf(row.pickup), rd = cityOf(row.dropoff), cp = cityOf(c.pickup), cd = cityOf(c.dropoff);
  if (rp && rd && rp === cp && rd === cd) s += 4;
  else if (rp && rd && rp === cd && rd === cp) s += 1;
  else if ((rp && rp === cp) || (rd && rd === cd)) s += 1;
  if (row.dateFrom && c.trip_date) {
    const d = (Date.parse(c.trip_date) - Date.parse(row.dateFrom)) / 864e5;
    const span = row.dateTo ? (Date.parse(row.dateTo) - Date.parse(row.dateFrom)) / 864e5 : 0;
    if (d >= -2 && d <= span + 2) s += 4;
    else if (Math.abs(d) <= 10) s += 1;
  }
  if (row.amount != null && c.price != null && (Math.abs(c.price - row.amount) < 1 || Math.abs(c.price - row.amount * 1.15) < 2)) s += 2;
  return s;
}

export async function planImport(rows: SheetRow[], partnerId: string | null): Promise<RowPlan[]> {
  const keys = [...new Set(rows.map((r) => r.phoneKey).filter((k) => k.length >= 6))];
  const cands = keys.length
    ? await prisma.$queryRawUnsafe<(Candidate & { key: string })[]>(
        `SELECT q.id::text, q.quote_reference ref, q.customer_name name, q.customer_phone phone, q.pickup_location pickup, q.drop_location dropoff,
                q.trip_date::text, q.quoted_price::float price, q.status::text, q.partner_id::text, q.driver_name, q.driver_cost::float,
                COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.quotation_id=q.id AND p.voided_at IS NULL),0)::float paid,
                (q.customer_name IS NOT NULL AND q.customer_name !~* '^name missing') is_complete_name,
                right(regexp_replace(COALESCE(q.customer_phone,''),'\\D','','g'),8) key
           FROM quotations q
          WHERE NOT COALESCE(q.is_test,false) AND right(regexp_replace(COALESCE(q.customer_phone,''),'\\D','','g'),8) = ANY($1::text[])
          ORDER BY q.trip_date NULLS LAST`, keys)
    : [];
  const leads = keys.length
    ? await prisma.$queryRawUnsafe<{ key: string; ref: string }[]>(
        `SELECT DISTINCT ON (k) k key, reference ref FROM (
           SELECT right(regexp_replace(COALESCE(customer_phone,''),'\\D','','g'),8) k, reference, received_at FROM lead_inbox) x
          WHERE k = ANY($1::text[]) ORDER BY k, received_at DESC`, keys).catch(() => [])
    : [];
  const clients = keys.length
    ? await prisma.$queryRawUnsafe<{ key: string; name: string }[]>(
        `SELECT right(regexp_replace(COALESCE(phone,''),'\\D','','g'),8) key, name FROM clients WHERE right(regexp_replace(COALESCE(phone,''),'\\D','','g'),8) = ANY($1::text[])`, keys).catch(() => [])
    : [];

  // Greedy: best-scoring (row, ride) pairs first, each ride used by at most one row.
  const pairs: { r: number; c: Candidate; s: number }[] = [];
  rows.forEach((row, r) => {
    for (const c of cands.filter((x) => x.key === row.phoneKey)) pairs.push({ r, c, s: score(row, c) });
  });
  pairs.sort((a, b) => b.s - a.s);
  const used = new Set<string>();
  const pick = new Map<number, { c: Candidate; s: number; tie: boolean }>();
  for (const p of pairs) {
    if (p.s < 5 || used.has(p.c.id) || pick.has(p.r)) continue; // 5 = route or date must agree, plus more
    const tie = pairs.some((o) => o.r === p.r && o.c.id !== p.c.id && !used.has(o.c.id) && o.s === p.s);
    pick.set(p.r, { c: p.c, s: p.s, tie });
    used.add(p.c.id);
  }

  // Same client + same route + same date twice in the paste = duplicate line.
  const seen = new Map<string, string>();

  return rows.map((row, r) => {
    const mine = cands.filter((x) => x.key === row.phoneKey);
    const got = pick.get(r);
    const plan: RowPlan = {
      row, kind: "create", target: null, others: mine.filter((c) => c.id !== got?.c.id),
      leadRef: leads.find((l) => l.key === row.phoneKey)?.ref ?? null,
      clientName: clients.find((c) => c.key === row.phoneKey)?.name ?? mine[0]?.name ?? null,
      changes: [], warnings: [...row.problems],
    };
    const dupKey = `${row.phoneKey}|${cityOf(row.pickup)}|${cityOf(row.dropoff)}|${row.dateFrom}`;
    if (seen.has(dupKey)) plan.warnings.push(`Same client, route and date as ${seen.get(dupKey)} — possible duplicate line`);
    else seen.set(dupKey, rowLabel(row));

    if (row.problems.some((p) => /Date not readable|pickup and a drop-off|No amount|No driver price/.test(p))) {
      plan.kind = "problem";
      return plan;
    }
    if (got && got.tie) {
      plan.kind = "choose";
      plan.target = got.c;
      plan.warnings.push("More than one ride of this client fits — pick the right one");
      return plan;
    }
    if (got) {
      const c = got.c;
      plan.target = c;
      const sameDriver = partnerId && c.partner_id === partnerId;
      if (c.partner_id && !sameDriver) {
        plan.kind = "problem";
        plan.warnings.push(`Already given to ${c.driver_name ?? "another driver"} in the CRM — left as it is`);
        return plan;
      }
      if (c.status === "cancelled") plan.warnings.push("This ride is Cancelled in the CRM");
      if (c.price != null && row.amount != null && Math.abs(c.price - row.amount) >= 1)
        plan.warnings.push(row.vat && c.price > row.amount
          ? `CRM price SAR ${c.price} includes VAT; sheet says SAR ${row.amount} + VAT. CRM price kept, so CRM profit shows the VAT part too`
          : `CRM price SAR ${c.price} vs sheet SAR ${row.amount}${row.vat ? " + VAT" : ""} — CRM price kept`);
      if (!sameDriver) plan.changes.push("Assign the driver");
      if (c.driver_cost == null || Math.abs((c.driver_cost ?? 0) - (row.driverPrice ?? 0)) >= 1) plan.changes.push(`Driver cost SAR ${row.driverPrice}`);
      if (c.price == null) plan.changes.push(`Set price SAR ${row.amount}`);
      if (c.paid <= 0) plan.changes.push(`Client paid SAR ${row.amount} (collected by the driver)`);
      if (c.status !== "completed" && c.status !== "cancelled" && row.dateTo && row.dateTo < new Date().toISOString().slice(0, 10)) plan.changes.push("Mark ride completed (no email)");
      plan.kind = plan.changes.length ? "update" : "done";
      return plan;
    }
    // No ride of this client fits: add a new ride. Reuse the existing client if the number is known.
    plan.changes.push(plan.clientName ? `New ride for existing client ${plan.clientName}` : "New client + new ride (name missing — add it later)");
    plan.changes.push(`Price SAR ${row.amount}${row.vat ? " (+ VAT noted)" : ""}, driver cost SAR ${row.driverPrice}`);
    if (row.dateTo && row.dateTo < new Date().toISOString().slice(0, 10)) plan.changes.push("Completed, client paid the driver (no email)");
    if (mine.length) plan.warnings.push(`This client already has ${mine.length} other ride(s) in the CRM: ${mine.map((m) => m.ref).join(", ")}`);
    if (row.dateFrom !== row.dateTo) plan.warnings.push(`Exact day unknown (${row.dateLabel}) — first day used`);
    return plan;
  });
}

// ---------- apply ----------

export type ApplyItem = { row: SheetRow; action: "update" | "create"; quotationId?: string | null };
export type ApplyResult = { line: number; ok: boolean; ref?: string; id?: string; message: string };

async function partnerInfo(partnerId: string) {
  const p = await prisma.$queryRawUnsafe<{ id: string; name: string; phone: string | null }[]>(
    `SELECT id::text, name, phone FROM partners WHERE id=$1::uuid`, partnerId);
  if (!p.length) throw new Error("Driver not found");
  return p[0];
}

async function assignDriver(id: string, partner: { id: string; name: string; phone: string | null }, cost: number, actor: string) {
  const cur = (await prisma.$queryRawUnsafe<{ partner_id: string | null; vehicle_plate: string | null; vehicle_detail: string | null }[]>(
    `SELECT partner_id::text, vehicle_plate, vehicle_detail FROM quotations WHERE id=$1::uuid`, id))[0];
  const next: ProposedAssignment = { partner_id: partner.id, driver_name: partner.name, driver_phone: partner.phone,
    vehicle_plate: cur?.vehicle_plate ?? null, vehicle_detail: cur?.vehicle_detail ?? null };
  if (cur?.partner_id && cur.partner_id !== partner.id) throw new Error("Ride already has another driver");
  const chk = await checkAssignment(id, next);
  await prisma.$executeRawUnsafe(
    `UPDATE quotations SET partner_id=$2::uuid, driver_name=$3, driver_phone=$4, partner_share_pct=0, driver_cost=$5::numeric,
            financial_status='confirmed', updated_at=now() WHERE id=$1::uuid`,
    id, partner.id, partner.name, partner.phone, cost);
  if (chk.changed) {
    await recordAssignment(id, next, chk, actor, cost);
    await logEvent(id, "driver_assigned", `${partner.name} (from driver sheet import)`);
  }
  await logEvent(id, "costs_saved", `driver cost SAR ${cost} (driver sheet import)`);
}

async function finishMoney(id: string, row: SheetRow, partnerName: string, actor: string) {
  const q = (await prisma.$queryRawUnsafe<{ status: string; paid: number; price: number | null }[]>(
    `SELECT q.status::text, q.quoted_price::float price, COALESCE((SELECT SUM(amount) FROM payments WHERE quotation_id=q.id AND voided_at IS NULL),0)::float paid
       FROM quotations q WHERE q.id=$1::uuid`, id))[0];
  if (!q || q.status === "cancelled") return;
  if (q.price == null && row.amount != null) await prisma.$executeRawUnsafe(`UPDATE quotations SET quoted_price=$2::numeric WHERE id=$1::uuid`, id, row.amount);
  if (q.paid <= 0 && row.amount) {
    await recordPayment(id, { amount: row.amount, method: "Other", closes_balance: true, paid_at: row.dateTo ?? null,
      note: `Collected by ${partnerName} (driver sheet import)${row.vat ? " — VAT charged on top, not part of profit" : ""}` }, actor);
  }
  const today = new Date().toISOString().slice(0, 10);
  if (q.status !== "completed" && row.dateTo && row.dateTo < today) {
    const { error } = await updateQuotationStatus(id, "completed", actor);
    if (error) throw new Error(error);
  }
  await prisma.$executeRawUnsafe(
    `UPDATE quotations SET profit = CASE WHEN driver_cost IS NOT NULL THEN COALESCE(actual_amount_paid,0)-driver_cost-extra_cost END WHERE id=$1::uuid`, id);
}

export async function applyImport(partnerId: string, items: ApplyItem[], actor: string): Promise<ApplyResult[]> {
  const partner = await partnerInfo(partnerId);
  const out: ApplyResult[] = [];
  for (const it of items) {
    const row = it.row;
    try {
      if (row.amount == null || row.driverPrice == null || !row.dateFrom || !row.dropoff) throw new Error("Row is incomplete — skipped");
      let id = it.quotationId ?? null;
      let ref: string | undefined;
      if (it.action === "create") {
        // Last duplicate guard: a ride for this number on the same date + route already exists → refuse.
        const dup = await prisma.$queryRawUnsafe<{ ref: string }[]>(
          `SELECT quote_reference ref FROM quotations WHERE NOT COALESCE(is_test,false)
             AND right(regexp_replace(COALESCE(customer_phone,''),'\\D','','g'),8)=$1 AND trip_date BETWEEN $2::date - 2 AND $3::date + 2
             AND lower(pickup_location) LIKE '%'||lower(split_part($4,' ',1))||'%'`,
          row.phoneKey, row.dateFrom, row.dateTo ?? row.dateFrom, row.pickup).catch(() => []);
        if (dup.length) throw new Error(`Looks like ${dup[0].ref} already — not added twice`);
        const known = await prisma.$queryRawUnsafe<{ name: string }[]>(
          `SELECT name FROM clients WHERE right(regexp_replace(COALESCE(phone,''),'\\D','','g'),8)=$1 ORDER BY updated_at DESC LIMIT 1`, row.phoneKey);
        const created = await createOpsQuotation({
          customer_name: known[0]?.name ?? "Name missing",
          customer_phone: row.phone,
          pickup_location: row.pickup,
          drop_location: row.dropoff,
          trip_type: "one_way",
          trip_date: row.dateFrom,
          quoted_price: row.amount,
          luggage_notes: null,
          price_notes: row.vat ? "+ VAT on top" : null,
          source: "whatsapp",
          stage: "ready",
        });
        id = created.id;
        ref = created.quote_reference;
        const note = [`Added from ${partner.name}'s sheet (${rowLabel(row)}${row.no ? `, #${row.no}` : ""}, date "${row.dateLabel}")`, row.notes].filter(Boolean).join(" — ");
        await prisma.$executeRawUnsafe(`UPDATE quotations SET admin_notes = COALESCE(admin_notes||E'\\n','') || $2 WHERE id=$1::uuid`, id, note.slice(0, 600));
      }
      if (!id) throw new Error("No ride chosen");
      await assignDriver(id, partner, row.driverPrice, actor);
      await finishMoney(id, row, partner.name, actor);
      if (!ref) ref = (await prisma.$queryRawUnsafe<{ r: string }[]>(`SELECT quote_reference r FROM quotations WHERE id=$1::uuid`, id))[0]?.r;
      out.push({ line: row.line, ok: true, ref, id, message: it.action === "create" ? "Added" : "Updated" });
    } catch (e) {
      out.push({ line: row.line, ok: false, message: e instanceof Error ? e.message : "Failed" });
    }
  }
  return out;
}

/** What the driver's own vendor ledger (the /vendor portal) already says was handed over, for reference only. */
export async function vendorLedgerTotals(): Promise<{ rides: number; paid: number } | null> {
  try {
    const r = await prisma.$queryRawUnsafe<{ rides: number; paid: number }[]>(
      `SELECT (SELECT count(*) FROM vendor_rides)::int rides, (SELECT COALESCE(SUM(amount),0) FROM vendor_payments WHERE voided_at IS NULL)::float paid`);
    return r[0] ?? null;
  } catch { return null; }
}

export async function addMainDriver(name: string, phone: string | null): Promise<string> {
  const n = name.trim();
  if (!n) throw new Error("Name is required");
  const r = await prisma.$queryRawUnsafe<{ id: string }[]>(
    `INSERT INTO partners (name, phone, default_share_pct, kind, notes) VALUES ($1,$2,0,'main','Added from driver sheet import — owner keeps the full margin')
     ON CONFLICT (name) DO UPDATE SET is_active=true RETURNING id::text`, n, phone?.trim() || null);
  return r[0].id;
}

/** Rides that still miss details the owner has to fill in herself. */
export async function incompleteRides() {
  return prisma.$queryRawUnsafe<{ id: string; ref: string; name: string | null; phone: string | null; route: string; trip_date: string | null; missing: string[] }[]>(
    `SELECT id::text, quote_reference ref, customer_name name, customer_phone phone,
            COALESCE(pickup_location,'?')||' → '||COALESCE(drop_location,'?') route, trip_date::text,
            array_remove(ARRAY[
              CASE WHEN customer_name IS NULL OR customer_name ~* '^name missing' THEN 'Client name' END,
              CASE WHEN quoted_price IS NULL THEN 'Price' END,
              CASE WHEN status::text='completed' AND partner_id IS NULL AND driver_name IS NULL THEN 'Driver' END,
              CASE WHEN status::text='completed' AND driver_cost IS NULL THEN 'Driver cost' END,
              CASE WHEN status::text='completed' AND COALESCE(actual_amount_paid,0)<=0 THEN 'Amount paid' END
            ], NULL) missing
       FROM quotations
      WHERE NOT COALESCE(is_test,false) AND status::text <> 'cancelled'
        AND ( customer_name IS NULL OR customer_name ~* '^name missing' OR quoted_price IS NULL AND status::text IN ('confirmed','assigned','completed')
              OR status::text='completed' AND (driver_cost IS NULL OR COALESCE(actual_amount_paid,0)<=0 OR (partner_id IS NULL AND driver_name IS NULL)) )
      ORDER BY trip_date DESC NULLS LAST LIMIT 200`);
}
