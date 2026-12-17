// Stage 1 end-to-end test against the LOCAL dev server (http://localhost:3000), which uses the production DB.
// Every record it creates is named "TEST Stage1 …" and its ids are written to exports/stage1-test-ids.json so
// scripts/test-stage1-cleanup.ts can delete exactly those rows (and nothing else) afterwards.
// Admin/vendor API calls use a session JWT minted locally with NEXTAUTH_SECRET (no real password is used);
// the supplier test uses a real supplier-login with a test account + generated password.
// Usage: npx tsx --env-file=.env.local scripts/test-stage1.ts
import { encode } from "next-auth/jwt";
import { randomBytes } from "crypto";
import { writeFileSync, existsSync, readFileSync } from "fs";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/password";
import { captureLead } from "@/lib/ops/lead-capture";
import { syncWebsiteLeads } from "@/lib/ops/leads";
import { SUPPLIER_FIELDS } from "@/lib/supplier/access";

const BASE = "http://localhost:3000";
const IDS_FILE = "exports/stage1-test-ids.json";
const ids: Record<string, string[]> = existsSync(IDS_FILE) ? JSON.parse(readFileSync(IDS_FILE, "utf8")) : {};
const keep = (k: string, v: string) => { (ids[k] ??= []).includes(v) || ids[k].push(v); writeFileSync(IDS_FILE, JSON.stringify(ids, null, 1)); };

let pass = 0, fail = 0;
const results: string[] = [];
function check(name: string, ok: boolean, detail = "") {
  ok ? pass++ : fail++;
  const line = `${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`;
  results.push(line); console.log(line);
}
const q1 = async <T = Record<string, unknown>>(sql: string, ...a: unknown[]) => (await prisma.$queryRawUnsafe<T[]>(sql, ...a))[0];

async function cookieFor(token: Record<string, unknown>) {
  const jwt = await encode({ token, secret: process.env.NEXTAUTH_SECRET! });
  return `next-auth.session-token=${jwt}`;
}
const J = (method: string, body: unknown, cookie?: string) => ({ method, headers: { "Content-Type": "application/json", ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });

async function credentialsLogin(provider: string, email: string, password: string, ip: string) {
  const c = await fetch(`${BASE}/api/auth/csrf`, { headers: { "x-forwarded-for": ip } });
  const { csrfToken } = await c.json();
  const csrfCookie = (c.headers.get("set-cookie") ?? "").split(";")[0];
  const r = await fetch(`${BASE}/api/auth/callback/${provider}`, {
    method: "POST", redirect: "manual",
    headers: { "Content-Type": "application/x-www-form-urlencoded", cookie: csrfCookie, "x-forwarded-for": ip },
    body: new URLSearchParams({ csrfToken, email, password, json: "true" }).toString(),
  });
  const setCookie = r.headers.getSetCookie?.() ?? [];
  const session = setCookie.find((s) => s.startsWith("next-auth.session-token="))?.split(";")[0] ?? null;
  const body = await r.json().catch(() => ({}));
  return { status: r.status, url: String(body.url ?? r.headers.get("location") ?? ""), session };
}

async function main() {
  const adminCookie = await cookieFor({ sub: "stage1-test", email: "stage1-test@localhost", role: "ADMIN" });
  const vendorCookie = await cookieFor({ sub: "vendor", email: "vendor@localhost", role: "VENDOR" });

  // ---------------------------------------------------------------- 1. public inquiry forms
  const quoteA = await (await fetch(`${BASE}/api/quotations`, J("POST", { customerName: "TEST Stage1 Quote A", customerPhone: "+966500000111", pickup: "TEST Riyadh", dropoff: "TEST Jeddah", travelDate: "2027-03-10", travelTime: "10:00", passengers: 2 }))).json();
  check("Quote form → 201 with reference", !!quoteA.quoteReference, quoteA.quoteReference ?? JSON.stringify(quoteA));
  if (quoteA.id) keep("quotations", quoteA.id);
  const quoteB = await (await fetch(`${BASE}/api/quotations`, J("POST", { customerName: "TEST Stage1 Quote B", customerPhone: "+966500000222", pickup: "TEST Riyadh", dropoff: "TEST Dammam", travelDate: "2027-03-10", travelTime: "11:00", passengers: 1 }))).json();
  check("Second quote request → 201", !!quoteB.quoteReference, quoteB.quoteReference ?? JSON.stringify(quoteB));
  if (quoteB.id) keep("quotations", quoteB.id);
  if (!quoteA.id || !quoteB.id) throw new Error("cannot continue without test quotations");
  const refNum = (r: string) => Number(r.split("-")[2]);
  check("New references continue after highest existing (≥0120)", refNum(quoteA.quoteReference) >= 120 && refNum(quoteB.quoteReference) > refNum(quoteA.quoteReference), `${quoteA.quoteReference}, ${quoteB.quoteReference}`);

  const bk = await fetch(`${BASE}/api/bookings`, J("POST", { pickupLocation: "TEST King Khalid Airport", dropoffLocation: "TEST Riyadh hotel", dateTime: "2027-03-12T09:30", passengers: 2, vehicleType: "SEDAN", customerName: "TEST Stage1 Booking", customerPhone: "+966500000333", customerEmail: process.env.ADMIN_EMAIL, notes: "TEST Stage1 — ignore" }));
  const bkJ = await bk.json();
  check("/book form → 201", bk.status === 201 && !!bkJ.bookingId, `${bk.status} ${bkJ.bookingRef ?? bkJ.error ?? ""}`);
  if (bkJ.bookingId) keep("bookings", bkJ.bookingId);

  const ld = await fetch(`${BASE}/api/leads`, { ...J("POST", { origin: "TEST Makkah", destination: "TEST Madinah", tripDate: "2027-03-15", customerName: "TEST Stage1 Lead", customerPhone: "+966500000444", passengers: "3", source: "stage1_test" }), headers: { "Content-Type": "application/json", "x-forwarded-for": "10.9.9.1" } });
  const ldJ = await ld.json();
  check("WhatsApp quote form (/api/leads) → 201", ld.status === 201 && !!ldJ.id, `${ld.status}`);
  if (ldJ.id) keep("leads", ldJ.id);

  const ct = await fetch(`${BASE}/api/contact`, { ...J("POST", { name: "TEST Stage1 Contact", email: process.env.ADMIN_EMAIL, phone: "+966500000555", message: "TEST Stage1 corporate RFQ — please ignore", service: "Corporate" }), headers: { "Content-Type": "application/json", "x-forwarded-for": "10.9.9.2" } });
  const ctJ = await ct.json();
  check("Contact / corporate form → 200/201", ct.ok && !!ctJ.id, `${ct.status}`);
  if (ctJ.id) keep("contact", ctJ.id);

  const keys = [`quotation:${quoteA.id}`, `quotation:${quoteB.id}`, `booking:${bkJ.bookingId}`, `leads:${ldJ.id}`, `contact:${ctJ.id}`];
  const expectSrc = ["website_request", "website_request", "website_booking", "website_form", "contact_form"];
  for (let i = 0; i < keys.length; i++) {
    const r = await q1<{ n: number; source: string; status: string; quotation_id: string | null; id: string }>(
      `SELECT count(*)::int n, max(source) source, max(status) status, max(quotation_id::text) quotation_id, max(id::text) id FROM lead_inbox WHERE external_key=$1`, keys[i]);
    check(`Lead Inbox has exactly 1 row at submit time for ${keys[i].split(":")[0]}`, r.n === 1 && r.source === expectSrc[i] && r.status === "new", `n=${r.n} source=${r.source}`);
    if (r.id) keep("lead_inbox", r.id);
  }
  const qa = await q1<{ quotation_id: string }>(`SELECT quotation_id::text FROM lead_inbox WHERE external_key=$1`, keys[0]);
  check("Quote-request lead is linked to its quotation", qa.quotation_id === quoteA.id);

  // ---------------------------------------------------------------- 2. duplicate prevention
  const again = await captureLead({ source: "website_request", externalKey: keys[0], name: "TEST Stage1 Quote A" });
  check("Re-capturing the same submission does not insert a second row", again.created === false);
  const before = (await q1<{ n: number }>(`SELECT count(*)::int n FROM lead_inbox`)).n;
  await syncWebsiteLeads();
  const dupCount = await q1<{ n: number }>(`SELECT count(*)::int n FROM lead_inbox WHERE external_key = ANY($1::text[])`, keys);
  check("Admin page-load sync adds no duplicates of captured leads", dupCount.n === keys.length, `before=${before}`);
  // the sync may legitimately add older never-synced website leads; record any it added today with TEST names only
  const ld2 = await fetch(`${BASE}/api/leads`, { ...J("POST", { origin: "TEST Makkah", destination: "TEST Taif", tripDate: "2027-03-16", customerName: "TEST Stage1 Lead again", customerPhone: "00966 50 000 0444", source: "stage1_test" }), headers: { "Content-Type": "application/json", "x-forwarded-for": "10.9.9.3" } });
  const ld2J = await ld2.json();
  if (ld2J.id) keep("leads", ld2J.id);
  const d = await q1<{ id: string; possible_duplicate_of: string | null }>(`SELECT id::text, possible_duplicate_of::text FROM lead_inbox WHERE external_key=$1`, `leads:${ld2J.id}`);
  if (d?.id) keep("lead_inbox", d.id);
  const first = await q1<{ id: string }>(`SELECT id::text FROM lead_inbox WHERE external_key=$1`, `leads:${ldJ.id}`);
  check("Same phone in a different format is flagged as possible duplicate (not merged/deleted)", d?.possible_duplicate_of === first.id);

  // ---------------------------------------------------------------- 3. assignment protection
  const pA = await q1<{ id: string }>(`INSERT INTO partners (name, phone, kind, default_share_pct, is_active) VALUES ('TEST Stage1 Supplier A', '+966500000901', 'local', 0, true) RETURNING id::text`);
  const pB = await q1<{ id: string }>(`INSERT INTO partners (name, phone, kind, default_share_pct, is_active) VALUES ('TEST Stage1 Supplier B', '+966500000902', 'local', 0, true) RETURNING id::text`);
  keep("partners", pA.id); keep("partners", pB.id);
  const fin = (qid: string, body: unknown, cookie = adminCookie) => fetch(`${BASE}/api/admin/quotations/${qid}/finance`, J("PATCH", body, cookie));

  const unauth = await fetch(`${BASE}/api/admin/quotations/${quoteA.id}/finance`, J("PATCH", { partner_id: pA.id }));
  check("Finance/assign API without session → 401", unauth.status === 401, `${unauth.status}`);
  let r = await fin(quoteA.id, { partner_id: pA.id, vehicle_plate: "TST 1111" });
  check("Assign A + plate to ride 1 (no conflict) → 200", r.status === 200, `${r.status} ${await r.text()}`);
  r = await fin(quoteB.id, { partner_id: pA.id });
  let rj = await r.json();
  check("Same supplier/driver on overlapping ride 2 → 409 warning", r.status === 409 && rj.needs_confirmation && rj.conflicts?.length === 1, `${r.status} matched_on=${rj.conflicts?.[0]?.matched_on}`);
  const q2now = await q1<{ partner_id: string | null }>(`SELECT partner_id::text FROM quotations WHERE id=$1::uuid`, quoteB.id);
  check("Nothing saved while waiting for confirmation", q2now.partner_id === null);
  r = await fin(quoteB.id, { partner_id: pB.id, vehicle_plate: "tst-1111" });
  rj = await r.json();
  check("Different driver but same vehicle plate (other format) → 409 vehicle conflict", r.status === 409 && rj.conflicts?.[0]?.matched_on?.includes("vehicle"), `${r.status}`);
  r = await fin(quoteB.id, { partner_id: pB.id, vehicle_plate: "TST 2222" });
  check("Different driver + vehicle → 200", r.status === 200, `${r.status}`);
  r = await fin(quoteB.id, { partner_id: pA.id, vehicle_plate: "TST 2222" });
  rj = await r.json();
  check("Replacing an existing assignment → 409 (replacing=true, conflict listed)", r.status === 409 && rj.replacing === true && rj.conflicts?.length === 1, `${r.status}`);
  check("Warning text names the current driver", String(rj.confirm_text ?? "").includes("TEST Stage1 Supplier B"));
  r = await fin(quoteB.id, { partner_id: pA.id, vehicle_plate: "TST 2222", confirm_assignment: true });
  check("Confirmed replace → 200", r.status === 200, `${r.status}`);
  const hist = await prisma.$queryRawUnsafe<{ driver_name: string; status: string; conflict_note: string | null }[]>(`SELECT driver_name, status, conflict_note FROM assignments WHERE quotation_id=$1::uuid ORDER BY created_at`, quoteB.id);
  check("History kept: B 'replaced', A 'active' with conflict note", hist.length === 2 && hist[0].status === "replaced" && hist[0].driver_name.includes("Supplier B") && hist[1].status === "active" && !!hist[1].conflict_note, JSON.stringify(hist.map((h) => h.status)));
  r = await fin(quoteB.id, { partner_id: pA.id, vehicle_plate: "TST 2222", vehicle_detail: "TEST sedan" });
  check("Re-saving the same driver (detail change only) → 200, no new history row", r.status === 200 && (await q1<{ n: number }>(`SELECT count(*)::int n FROM assignments WHERE quotation_id=$1::uuid`, quoteB.id)).n === 2);
  r = await fin(quoteB.id, { driver_cost: 300 });
  const sc = await q1<{ c: number }>(`SELECT supplier_cost::float c FROM assignments WHERE quotation_id=$1::uuid AND status='active'`, quoteB.id);
  check("Driver cost saved → active assignment supplier_cost synced", r.status === 200 && sc.c === 300, `${r.status} ${sc?.c}`);
  const ev = await q1<{ n: number }>(`SELECT count(*)::int n FROM booking_events WHERE quotation_id=$1::uuid AND kind='assignment_conflict_confirmed'`, quoteB.id);
  check("Timeline event logged for the confirmed conflict", ev.n === 1);

  // ---------------------------------------------------------------- 4. existing quotation / payment workflow
  r = await fetch(`${BASE}/api/admin/quotations/${quoteB.id}/price`, J("PATCH", { quoted_price: 500 }, adminCookie));
  check("Set price (existing price API) → 200", r.status === 200, `${r.status}`);
  r = await fetch(`${BASE}/api/admin/quotations/${quoteB.id}/payments`, J("POST", { amount: 200, method: "cash" }, adminCookie));
  rj = await r.json();
  check("Record payment (existing ledger) → partial", r.ok && rj.status === "partial", `${r.status} ${JSON.stringify(rj).slice(0, 120)}`);
  r = await fetch(`${BASE}/api/admin/quotations/${quoteB.id}/payments`, J("POST", { amount: 400, method: "cash" }, adminCookie));
  check("Overpayment still rejected by existing rule", r.status === 400, `${r.status}`);
  const pdf = await fetch(`${BASE}/api/quotations/${quoteB.id}/invoice`, { headers: { cookie: adminCookie } });
  check("Quotation PDF still generates", pdf.status === 200 && (pdf.headers.get("content-type") ?? "").includes("pdf"), `${pdf.status} ${pdf.headers.get("content-type")}`);
  for (const path of ["/admin", "/admin/leads", "/admin/quotations", `/admin/quotations/${quoteB.id}`, "/admin/reports", "/admin/drivers"]) {
    const pg = await fetch(`${BASE}${path}`, { headers: { cookie: adminCookie }, redirect: "manual" });
    const html = pg.status === 200 ? await pg.text() : "";
    check(`Admin page ${path} renders`, pg.status === 200 && !html.includes("Application error"), `${pg.status}`);
    if (path === `/admin/quotations/${quoteB.id}`) check("Detail page shows Assignment history", html.includes("Assignment history") && html.includes("Replaced"));
    if (path === "/admin/leads") check("Lead Inbox list shows possible-duplicate label", html.includes("Possible duplicate of"));
  }

  // ---------------------------------------------------------------- 5. supplier cost-only access + isolation
  const pwA = randomBytes(12).toString("base64url"), pwB = randomBytes(12).toString("base64url");
  const uA = await q1<{ id: string }>(`INSERT INTO supplier_users (partner_id, email, name, password_hash) VALUES ($1::uuid, 'stage1-supplier-a@test.localhost', 'TEST Stage1 Supplier A', $2) RETURNING id::text`, pA.id, await hashPassword(pwA));
  const uB = await q1<{ id: string }>(`INSERT INTO supplier_users (partner_id, email, name, password_hash) VALUES ($1::uuid, 'stage1-supplier-b@test.localhost', 'TEST Stage1 Supplier B', $2) RETURNING id::text`, pB.id, await hashPassword(pwB));
  keep("supplier_users", uA.id); keep("supplier_users", uB.id);
  const badLogin = await credentialsLogin("supplier-login", "stage1-supplier-a@test.localhost", "wrong-password-123", "10.8.0.1");
  check("Supplier login with wrong password → no session", !badLogin.session, badLogin.url);
  const la = await credentialsLogin("supplier-login", "stage1-supplier-a@test.localhost", pwA, "10.8.0.2");
  const lb = await credentialsLogin("supplier-login", "stage1-supplier-b@test.localhost", pwB, "10.8.0.3");
  check("Supplier A real login (scrypt hash) → session", !!la.session);
  check("Supplier B real login → session", !!lb.session);
  const sa = await (await fetch(`${BASE}/api/supplier/bookings`, { headers: { cookie: la.session! } })).json();
  const refsA = (sa.bookings ?? []).map((b: { reference: string }) => b.reference);
  check("Supplier A sees only its own rides (both test rides, nothing else)", refsA.length === 0 || refsA.every((x: string) => [quoteA.quoteReference, quoteB.quoteReference].includes(x)), refsA.join(","));
  // test rows are is_test=false only because they came through the public form; listSupplierBookings includes them
  const leakKeys = new Set<string>();
  for (const b of sa.bookings ?? []) for (const k of Object.keys(b)) if (!(SUPPLIER_FIELDS as readonly string[]).includes(k)) leakKeys.add(k);
  check("Supplier response contains only allow-listed fields", leakKeys.size === 0, [...leakKeys].join(","));
  const bodyA = JSON.stringify(sa);
  check("No selling price / payment / margin / other supplier in supplier A response", !/quoted_price|"500"|actual_amount_paid|profit|margin|share|Supplier B|admin_notes|customer_email/i.test(bodyA));
  check("Supplier A sees its agreed cost (SAR 300) on ride 2", (sa.bookings ?? []).some((b: { reference: string; supplier_cost: number }) => b.reference === quoteB.quoteReference && b.supplier_cost === 300));
  const sb = await (await fetch(`${BASE}/api/supplier/bookings?partnerId=${pA.id}&partner_id=${pA.id}`, { headers: { cookie: lb.session! } })).json();
  check("Supplier B (replaced on ride 2) sees none of A's rides, even with A's id in the URL", (sb.bookings ?? []).length === 0, JSON.stringify(sb).slice(0, 120));
  const pageA = await fetch(`${BASE}/supplier`, { headers: { cookie: la.session! }, redirect: "manual" });
  const pageHtml = pageA.status === 200 ? await pageA.text() : "";
  check("/supplier page renders for supplier A without selling price", pageA.status === 200 && pageHtml.includes(quoteB.quoteReference) && !pageHtml.includes("SAR 500"), `${pageA.status}`);
  for (const [label, url] of [["admin API", "/api/admin/quotations"], ["vendor API (Asim)", "/api/vendor"]] as const) {
    const x = await fetch(`${BASE}${url}`, { headers: { cookie: la.session! } });
    check(`Supplier session blocked from ${label}`, x.status === 403, `${x.status}`);
  }
  const adminOnSupplier = await fetch(`${BASE}/api/supplier/bookings`, { headers: { cookie: adminCookie } });
  check("Admin session gets 403 on supplier API (no partner id)", adminOnSupplier.status === 403, `${adminOnSupplier.status}`);
  const noSess = await fetch(`${BASE}/api/supplier/bookings`);
  check("Supplier API without session → 401", noSess.status === 401, `${noSess.status}`);
  const vend = await fetch(`${BASE}/api/vendor`, { headers: { cookie: vendorCookie } });
  const vendJ = await vend.json().catch(() => ({}));
  check("Asim's vendor API unchanged (still returns quoted amount + profit)", vend.status === 200 && JSON.stringify(vendJ).includes("quoted_amount") && JSON.stringify(vendJ).includes("profit"), `${vend.status}`);

  // ---------------------------------------------------------------- 6. urgent notifications (local)
  const cronNo = await fetch(`${BASE}/api/cron/urgent-bookings`);
  check("Cron without secret → 401", cronNo.status === 401, `${cronNo.status}`);
  const today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); // KSA date
  const ul = await q1<{ id: string; reference: string }>(`INSERT INTO lead_inbox (source, external_key, status, customer_name, customer_phone, pickup, dropoff, trip_date, trip_time)
     VALUES ('manual', 'stage1-test:urgent', 'new', 'TEST Stage1 Urgent lead', '+966500000666', 'TEST Jeddah Airport', 'TEST Makkah', $1::date, '23:00') RETURNING id::text, reference`, today);
  keep("lead_inbox", ul.id);
  const cron1 = await (await fetch(`${BASE}/api/cron/urgent-bookings`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })).json();
  check("Cron with secret → digest includes the unanswered same-day lead and email sent", cron1.leadDigest?.leads?.includes(ul.reference) && cron1.leadDigest?.email === true, JSON.stringify(cron1.leadDigest));
  const cron2 = await (await fetch(`${BASE}/api/cron/urgent-bookings`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })).json();
  check("Second run within 3h does not re-alert the same lead", !cron2.leadDigest?.leads?.includes(ul.reference), JSON.stringify(cron2.leadDigest));

  // ---------------------------------------------------------------- 7. login rate limits (must run last: blocks this IP for 15 min)
  for (const [provider, kind] of [["admin-login", "admin"], ["vendor-login", "vendor"]] as const) {
    let last = { url: "", session: null as string | null, status: 0 };
    const ip = `10.7.0.${kind === "admin" ? 1 : 2}`;
    for (let i = 1; i <= 11; i++) last = await credentialsLogin(provider, `ratelimit-test-${kind}@test.localhost`, `wrong-${i}-password`, ip);
    const tenth = last;
    check(`${kind} login: 11th wrong attempt from one IP is throttled`, tenth.url.includes("TooManyAttempts") && !tenth.session, tenth.url.slice(0, 120));
    const otherIp = await credentialsLogin(provider, `ratelimit-test-${kind}@test.localhost`, "wrong-again", "10.7.9.9");
    check(`${kind} login: same account from a new IP is also throttled (per-account limit)`, otherIp.url.includes("TooManyAttempts"), otherIp.url.slice(0, 120));
  }

  console.log(`\n${pass} passed, ${fail} failed`);
  writeFileSync("exports/stage1-test-results.txt", results.join("\n") + `\n\n${pass} passed, ${fail} failed\n`);
  await prisma.$disconnect();
  process.exit(fail ? 1 : 0);
}
main().catch(async (e) => { console.error("TEST CRASH:", e); await prisma.$disconnect(); process.exit(2); });
