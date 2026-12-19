"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Candidate, RowPlan, ApplyResult } from "@/lib/ops/sheet-import";
import { readXlsx, tabToTsv, type SheetTab } from "@/lib/xlsx-lite";

const isRideTab = (t: SheetTab) => t.rows.some((r) => r.some((c) => /route/i.test(c)) && r.some((c) => /date/i.test(c)));
const label = (r: { tab: string | null; sheetRow: number }) => `${r.tab ? `${r.tab} ` : ""}row ${r.sheetRow}`;

type Driver = { id: string; name: string; kind: string; share: number };
type Choice = { on: boolean; target: string }; // target: quotation id, or "new"

const KIND: Record<RowPlan["kind"], { label: string; tone: string }> = {
  update: { label: "Found in CRM — will update", tone: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  create: { label: "Not in CRM — will add", tone: "bg-sky-50 text-sky-700 ring-sky-200" },
  choose: { label: "Your choice needed", tone: "bg-amber-50 text-amber-700 ring-amber-200" },
  done: { label: "Already up to date", tone: "bg-slate-100 text-slate-600 ring-slate-200" },
  problem: { label: "Check this row", tone: "bg-rose-50 text-rose-700 ring-rose-200" },
};
const ORDER: RowPlan["kind"][] = ["choose", "problem", "update", "create", "done"];
const sar = (n: number) => `SAR ${Math.round(n).toLocaleString("en-US")}`;
const ride = (c: Candidate) => `${c.ref} · ${c.name ?? "no name"} · ${c.pickup ?? "?"} → ${c.dropoff ?? "?"} · ${c.trip_date ?? "no date"}${c.price != null ? ` · SAR ${c.price}` : ""}`;

export function ImportClient({ drivers, vendor }: { drivers: Driver[]; vendor: { rides: number; paid: number } | null }) {
  const router = useRouter();
  const asim = drivers.find((d) => /asim/i.test(d.name));
  const [driverId, setDriverId] = useState(asim?.id ?? "");
  const [text, setText] = useState("");
  const [file, setFile] = useState<{ name: string; tabs: SheetTab[] } | null>(null);
  const [tabOn, setTabOn] = useState<Record<string, boolean>>({});
  const [plans, setPlans] = useState<RowPlan[] | null>(null);
  const [choice, setChoice] = useState<Record<number, Choice>>({});
  const [busy, setBusy] = useState<"" | "check" | "save" | "driver">("");
  const [error, setError] = useState("");
  const [results, setResults] = useState<ApplyResult[] | null>(null);
  const driver = drivers.find((d) => d.id === driverId);

  async function call(body: unknown) {
    const r = await fetch("/api/admin/import/driver-sheet", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ?? `Error ${r.status}`);
    return j;
  }

  async function onFile(f: File | undefined) {
    if (!f) return;
    setError(""); setPlans(null); setResults(null);
    try {
      const tabs = await readXlsx(await f.arrayBuffer());
      setFile({ name: f.name, tabs });
      setTabOn(Object.fromEntries(tabs.map((t) => [t.name, isRideTab(t)])));
    } catch (e) { setError(e instanceof Error ? e.message : "Could not read the file"); }
  }

  async function check() {
    setBusy("check"); setError(""); setResults(null);
    try {
      const body = file
        ? { action: "preview", partnerId: driverId || null, tabs: file.tabs.filter((t) => tabOn[t.name]).map((t) => ({ name: t.name, text: tabToTsv(t) })) }
        : { action: "preview", text, partnerId: driverId || null };
      const j = await call(body);
      const p = j.plans as RowPlan[];
      setPlans(p);
      setChoice(Object.fromEntries(p.map((x) => [x.row.line, { on: x.kind === "update" || x.kind === "create", target: x.target?.id ?? "new" }])));
    } catch (e) { setError(e instanceof Error ? e.message : "Failed"); } finally { setBusy(""); }
  }

  async function addAsim() {
    setBusy("driver"); setError("");
    try { const j = await call({ action: "add_driver", name: "Asim" }); setDriverId(j.id); router.refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "Failed"); } finally { setBusy(""); }
  }

  const ticked = useMemo(() => (plans ?? []).filter((p) => choice[p.row.line]?.on), [plans, choice]);
  const sums = useMemo(() => {
    const all = plans ?? [];
    const profit = (xs: RowPlan[]) => xs.reduce((s, p) => s + ((p.row.amount ?? 0) - (p.row.driverPrice ?? 0)), 0);
    return {
      profit: profit(all), yes: profit(all.filter((p) => p.row.profitReceived === true)), no: profit(all.filter((p) => p.row.profitReceived !== true)),
      ticked: profit(ticked),
    };
  }, [plans, ticked]);

  async function save() {
    if (!driverId) { setError("Choose the driver first"); return; }
    setBusy("save"); setError("");
    try {
      const items = ticked.map((p) => {
        const t = choice[p.row.line]?.target ?? "new";
        return t === "new" ? { row: p.row, action: "create" } : { row: p.row, action: "update", quotationId: t };
      });
      const j = await call({ action: "apply", partnerId: driverId, items });
      setResults(j.results as ApplyResult[]);
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Failed"); } finally { setBusy(""); }
  }

  const grouped = ORDER.map((k) => ({ k, rows: (plans ?? []).filter((p) => p.kind === k) })).filter((g) => g.rows.length);

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 md:grid-cols-[240px_1fr]">
          <div className="space-y-3">
            <div>
              <div className="text-xs font-semibold text-slate-500">1. Whose sheet is it?</div>
              <select value={driverId} onChange={(e) => setDriverId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Choose driver…</option>
                {drivers.map((d) => <option key={d.id} value={d.id}>{d.name}{d.kind === "local" ? " (local)" : ""}</option>)}
              </select>
              {!asim && (
                <button onClick={addAsim} disabled={busy !== ""} className="mt-2 w-full rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50">
                  {busy === "driver" ? "Adding…" : "+ Add Asim as a driver"}
                </button>
              )}
              {driver && driver.share > 0 && (
                <p className="mt-2 text-xs text-amber-700">{driver.name}&apos;s default share is {driver.share}%. Rides saved here use 0%, so the whole profit counts as yours.</p>
              )}
            </div>
            {vendor && vendor.rides > 0 && (
              <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                Asim&apos;s own vendor page already lists <b>{vendor.rides}</b> rides and <b>{sar(vendor.paid)}</b> paid to you. That page stays as it is.
              </div>
            )}
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500">2. Upload the sheet (.xlsx) — or paste rows below</div>
            <label className="mt-1 flex cursor-pointer items-center justify-between gap-3 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 px-4 py-3 text-sm hover:bg-emerald-50">
              <span className="font-semibold text-emerald-800">{file ? file.name : "Choose the .xlsx file (Google Sheets → File → Download → Microsoft Excel)"}</span>
              <span className="rounded-lg bg-white px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">{file ? "Change" : "Browse"}</span>
              <input type="file" accept=".xlsx" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
            {file && (
              <div className="mt-2 flex flex-wrap gap-2">
                {file.tabs.map((t) => (
                  <label key={t.name} className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs ring-1 ${tabOn[t.name] ? "bg-emerald-600 text-white ring-emerald-600" : "bg-white text-slate-600 ring-slate-200"}`}>
                    <input type="checkbox" className="h-3 w-3" checked={!!tabOn[t.name]} onChange={(e) => setTabOn({ ...tabOn, [t.name]: e.target.checked })} />
                    {t.name}{!isRideTab(t) ? " (not rides)" : ""}
                  </label>
                ))}
              </div>
            )}
            {!file && (
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} placeholder={"Or paste rows copied from the sheet, with the header row"}
                className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-mono text-xs" />
            )}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button onClick={check} disabled={busy !== "" || (!file && !text.trim())} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {busy === "check" ? "Checking…" : "3. Check matches"}
              </button>
              <span className="text-xs text-slate-500">Checking changes nothing.</span>
            </div>
          </div>
        </div>
        {error && <p className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      </section>

      {plans && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              ["Rows read", String(plans.length)],
              ["Profit in sheet", sar(sums.profit)],
              ["Marked received", sar(sums.yes)],
              ["Not received yet", sar(sums.no)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-slate-50 p-3"><div className="text-xs text-slate-500">{k}</div><div className="text-lg font-bold text-slate-900">{v}</div></div>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">“Received” is only shown here. It is not saved per ride. Record money Asim hands you on the Drivers page.</p>

          <div className="mt-4 space-y-5">
            {grouped.map(({ k, rows }) => (
              <div key={k}>
                <div className="mb-2 flex items-center gap-2"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${KIND[k].tone}`}>{KIND[k].label}</span><span className="text-xs text-slate-400">{rows.length}</span></div>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {rows.map((p) => {
                    const c = choice[p.row.line] ?? { on: false, target: "new" };
                    const options = [p.target, ...p.others].filter((x): x is Candidate => !!x);
                    const blocked = p.row.problems.some((w) => /Date not|drop-off|No amount|No driver price/.test(w)) || p.warnings.some((w) => /Already given/.test(w));
                    const canTick = k !== "done" && !blocked;
                    return (
                      <div key={p.row.line} className="grid gap-2 p-3 text-sm md:grid-cols-[28px_1.2fr_1fr]">
                        <input type="checkbox" className="mt-1 h-4 w-4" disabled={!canTick} checked={c.on} onChange={(e) => setChoice({ ...choice, [p.row.line]: { ...c, on: e.target.checked } })} />
                        <div>
                          <div className="font-semibold text-slate-900">{p.row.no ? `#${p.row.no} · ` : ""}{p.row.route}</div>
                          <div className="text-[11px] text-slate-400">{label(p.row)}</div>
                          <div className="text-xs text-slate-500">{p.row.dateLabel} · {p.row.phone}</div>
                          <div className="mt-0.5 text-xs text-slate-600">
                            {p.row.amount != null ? sar(p.row.amount) : "no amount"}{p.row.vat ? " + VAT" : ""} · driver {p.row.driverPrice != null ? sar(p.row.driverPrice) : "?"} ·{" "}
                            <b className="text-emerald-700">profit {p.row.amount != null && p.row.driverPrice != null ? sar(p.row.amount - p.row.driverPrice) : "?"}</b>
                            {p.row.profitReceived != null && <span className={`ml-1 ${p.row.profitReceived ? "text-emerald-600" : "text-amber-600"}`}>({p.row.profitReceived ? "received" : "not received"})</span>}
                          </div>
                          {p.row.notes && <div className="mt-0.5 text-xs italic text-slate-400">Sheet note: {p.row.notes}</div>}
                        </div>
                        <div className="space-y-1">
                          {options.length > 0 && (
                            <select value={c.target} onChange={(e) => setChoice({ ...choice, [p.row.line]: { ...c, target: e.target.value, on: true } })} className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs">
                              {options.map((o) => <option key={o.id} value={o.id}>{ride(o)}</option>)}
                              <option value="new">Add as a new ride</option>
                            </select>
                          )}
                          {options.length === 0 && p.target == null && <div className="text-xs text-sky-700">{p.clientName ? `Client ${p.clientName} exists — new ride only` : "New client"}{p.leadRef ? ` · lead ${p.leadRef} has this number` : ""}</div>}
                          {p.changes.map((x) => <div key={x} className="text-xs text-slate-600">• {x}</div>)}
                          {p.warnings.map((x) => <div key={x} className="text-xs text-amber-700">⚠ {x}</div>)}
                          {p.target && <Link href={`/admin/quotations/${p.target.id}`} target="_blank" className="text-xs font-semibold text-emerald-700 hover:underline">Open {p.target.ref}</Link>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
            <button onClick={save} disabled={busy !== "" || !ticked.length || !driverId} className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
              {busy === "save" ? "Saving…" : `Save ticked rows (${ticked.length})`}
            </button>
            <span className="text-sm text-slate-600">Profit on ticked rows: <b>{sar(sums.ticked)}</b></span>
            {!driverId && <span className="text-xs text-rose-600">Choose the driver first.</span>}
          </div>
        </section>
      )}

      {results && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Saved: {results.filter((r) => r.ok).length} of {results.length}</h2>
          <div className="mt-2 space-y-1 text-sm">
            {results.map((r) => (
              <div key={r.line} className={r.ok ? "text-emerald-700" : "text-rose-700"}>
                {(() => { const pl = plans?.find((x) => x.row.line === r.line); return pl ? label(pl.row) : `Row ${r.line}`; })()}: {r.message}{r.ref && r.id ? <> · <Link href={`/admin/quotations/${r.id}`} className="font-semibold underline">{r.ref}</Link></> : null}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
