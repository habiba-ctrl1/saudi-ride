"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronDown, CircleHelp, Loader2, Search, Wallet, X } from "lucide-react";
import { toast } from "sonner";
import type { OldRide } from "@/lib/ops/old-rides";
import { guessLang, buildPastAskMessage } from "@/lib/ops/upcoming-message";
import { WaBiz } from "@/components/admin/crm/WaBiz";
import { CityThumb } from "@/components/admin/crm/visuals";
import { CountUp } from "@/components/admin/crm/CountUp";
import { crmPost, errText, field, primary, soft, useCrm } from "@/components/admin/crm/CrmActions";
import { OldTabs } from "./OldTabs";

export type OldDriver = { id: string; name: string };
const money = (n: number, cur = "SAR") => `${cur} ${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
const day = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const month = (m: string) => new Date(`${m}-15T12:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const profitOf = (r: OldRide) => (r.paid != null && r.driver_cost != null ? r.paid - r.driver_cost - r.extra_cost : null);
const needs = (r: OldRide) => r.driver_cost == null;

export default function OldRidesClient({ toCheck, done, drivers, startTab }: { toCheck: OldRide[]; done: OldRide[]; drivers: OldDriver[]; startTab?: string }) {
  const router = useRouter();
  const { refresh } = useCrm();
  const [tab, setTab] = useState<"check" | "done">(startTab === "done" || !toCheck.length ? "done" : "check");
  const [onlyMissing, setOnlyMissing] = useState(startTab === "cost");
  const [q, setQ] = useState("");
  const reload = () => { router.refresh(); void refresh(); };
  const s = q.trim().toLowerCase();
  const hit = (r: OldRide) => !s || [r.name, r.phone, r.email, r.ref, r.pickup, r.dropoff].some((v) => (v ?? "").toLowerCase().includes(s));
  const check = toCheck.filter(hit);
  const missing = done.filter(needs).length;
  const rides = done.filter((r) => hit(r) && (!onlyMissing || needs(r)));
  const months = new Map<string, OldRide[]>();
  for (const r of rides) months.set(r.trip_date.slice(0, 7), [...(months.get(r.trip_date.slice(0, 7)) ?? []), r]);
  // Other currencies are not converted, so the totals are SAR rides only.
  const sum = (l: OldRide[]) => l.filter((r) => r.currency === "SAR").reduce((a, r) => ({ paid: a.paid + (r.paid ?? 0), profit: a.profit + (profitOf(r) ?? 0) }), { paid: 0, profit: 0 });

  const tile = (k: "check" | "done", n: number, t: string, h: string, tone: string, Icon: typeof Wallet) => (
    <button type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`flex items-center gap-4 rounded-2xl p-4 text-left transition ${tab === k ? `bg-gradient-to-br ${tone} text-white shadow-lg` : "border border-slate-200 bg-white text-slate-900 hover:-translate-y-0.5 hover:shadow-md"}`}>
      <Icon className="h-7 w-7 shrink-0" /><span className="flex-1"><b className="block">{t}</b><span className="text-sm">{h}</span></span><b className="text-3xl"><CountUp value={n} /></b>
    </button>
  );
  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <OldTabs active="rides" />
      <div className="grid gap-3 sm:grid-cols-2">
        {tile("check", check.length, "Did these happen?", "Tell the CRM once: yes or no", "from-amber-600 to-orange-700", CircleHelp)}
        {tile("done", done.length, "Completed rides", "Saved with customer details and profit", "from-emerald-600 to-teal-700", CheckCircle2)}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {tab === "done" && missing > 0 && <button type="button" aria-pressed={onlyMissing} onClick={() => setOnlyMissing(!onlyMissing)} className={`min-h-10 rounded-xl px-3.5 text-sm font-semibold ${onlyMissing ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-700"}`}>Driver cost missing <b>{missing}</b></button>}
        <div className="relative ml-auto w-full sm:w-64"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input aria-label="Search old rides" className={`${field} mt-0 pl-9`} placeholder="Name, phone, city" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>

      {tab === "check" && (check.length ? <ul className="space-y-2">{check.map((r) => <CheckRow key={r.id} r={r} drivers={drivers} onChanged={reload} />)}</ul> : <Empty text="Nothing to check." />)}
      {tab === "done" && (rides.length ? [...months].map(([m, l], i) => {
        const t = sum(l), miss = l.filter(needs).length;
        return (
          <details key={`${m}${onlyMissing}${!!s}`} open={i === 0 || onlyMissing || !!s} className="group/m overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-5 gap-y-1 p-4 hover:bg-slate-50">
              <b className="text-base text-slate-900">{month(m)}</b><span className="text-sm text-slate-600">{l.length} rides</span>
              <span className="ml-auto text-sm text-slate-700">Received <b>{money(t.paid)}</b></span><span className="text-sm text-emerald-800">Profit <b>{money(t.profit)}</b>{miss > 0 && <span className="text-slate-600"> without {miss}</span>}</span>
              <ChevronDown className="h-4 w-4 text-slate-500 transition-transform group-open/m:rotate-180" />
            </summary>
            <ul className="divide-y divide-slate-100 border-t border-slate-100">{l.map((r) => <DoneRow key={`${r.id}${r.driver_cost}`} r={r} drivers={drivers} onChanged={reload} />)}</ul>
          </details>
        );
      }) : <Empty text="No rides found." />)}
      {tab === "done" && rides.length > 0 && <p className="text-xs text-slate-600">Totals are SAR rides. &quot;Without 5&quot; means 5 rides have no driver cost yet, so their profit is not counted.</p>}
    </div>
  );
}

const Empty = ({ text }: { text: string }) => <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-600">{text}</div>;
const Drivers = ({ drivers, value, onChange }: { drivers: OldDriver[]; value: string; onChange: (v: string) => void }) => (
  <select aria-label="Driver" className={field} value={value} onChange={(e) => onChange(e.target.value)}><option value="">Driver not chosen</option>{drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
);

/** A priced ride whose date passed: one click "did not happen", or yes + money → completed. No email goes out. */
function CheckRow({ r, drivers, onChanged }: { r: OldRide; drivers: OldDriver[]; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [paid, setPaid] = useState(String(r.paid || r.price || ""));
  const [cost, setCost] = useState("");
  const [driver, setDriver] = useState(r.partner_id ?? "");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false); // completed, but cost still to save
  const profit = cost !== "" && paid !== "" ? Number(paid) - Number(cost) - r.extra_cost : null;
  async function run(fn: () => Promise<unknown>, msg: string) {
    setBusy(true);
    try { await fn(); toast.success(`${r.name}: ${msg}`); onChanged(); } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  }
  const complete = () => run(async () => {
    if (!saved) { await crmPost(`/api/admin/desk/${r.id}`, { action: "complete", amount: Number(paid), method: "Cash", sendReceipt: false }); setSaved(true); }
    if (cost !== "" || (driver && driver !== r.partner_id)) await crmPost(`/api/admin/quotations/${r.id}/finance`, { ...(driver && driver !== r.partner_id ? { partner_id: driver } : {}), ...(cost !== "" ? { driver_cost: Number(cost) } : {}) }, "PATCH");
  }, `completed${profit != null ? `, profit ${money(profit, r.currency)}` : ""}`);
  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <CityThumb dropoff={r.dropoff} pickup={r.pickup} className="h-12 w-12" />
        <div className="min-w-0 flex-1 basis-52">
          <Link href={`/admin/quotations/${r.id}`} className="font-bold text-slate-900 hover:underline">{r.name}</Link>
          <p className="text-sm text-slate-700"><bdi>{r.pickup}</bdi> → <bdi>{r.dropoff}</bdi></p>
          <p className="text-xs text-slate-600">{day(r.trip_date)} · {r.ref}{r.price != null ? ` · price ${money(r.price, r.currency)}` : ""}{r.asked_at ? " · asked already" : ""}</p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <button type="button" className={primary} aria-expanded={open} onClick={() => setOpen(!open)}><CheckCircle2 className="h-4 w-4" /> Ride happened</button>
          <button type="button" className={soft} disabled={busy || saved} onClick={() => run(() => crmPost(`/api/admin/desk/${r.id}`, { action: "lost" }), "closed, details stay saved")}><X className="h-4 w-4" /> Did not happen</button>
          {r.phone && <WaBiz phone={r.phone} className={`${soft} [&>svg]:h-5 [&>svg]:w-5 [&>svg]:text-[#1da851]`} title="Ask on WhatsApp Business"
            text={buildPastAskMessage({ customer_name: r.name, pickup: r.pickup, dropoff: r.dropoff, trip_date: r.trip_date }, guessLang(null, r.name))}><span className="sr-only">Ask on WhatsApp Business</span></WaBiz>}
        </div>
      </div>
      {open && (
        <div className="mt-3 grid items-end gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-4">
          <label className="text-xs font-semibold text-slate-700">Customer paid ({r.currency})<input className={field} type="number" min={0} disabled={saved} value={paid} onChange={(e) => setPaid(e.target.value)} /></label>
          <label className="text-xs font-semibold text-slate-700">Paid to driver<input className={field} type="number" min={0} placeholder="can be added later" value={cost} onChange={(e) => setCost(e.target.value)} /></label>
          <label className="text-xs font-semibold text-slate-700">Driver<Drivers drivers={drivers} value={driver} onChange={setDriver} /></label>
          <button type="button" className={primary} disabled={busy || !(Number(paid) > 0)} onClick={complete}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Mark completed</button>
          <p className="text-sm sm:col-span-4">{profit != null ? <b className={profit < 0 ? "text-rose-700" : "text-emerald-800"}>Profit: {money(profit, r.currency)}</b> : <span className="text-slate-600">Type what the driver got to see the profit.</span>} <span className="text-slate-600">Nothing is sent to the customer.</span></p>
        </div>
      )}
    </li>
  );
}

function DoneRow({ r, drivers, onChanged }: { r: OldRide; drivers: OldDriver[]; onChanged: () => void }) {
  const [cost, setCost] = useState("");
  const [driver, setDriver] = useState(r.partner_id ?? "");
  const [busy, setBusy] = useState(false);
  const p = profitOf(r), live = cost !== "" && r.paid != null ? r.paid - Number(cost) - r.extra_cost : null;
  async function save() {
    setBusy(true);
    try {
      await crmPost(`/api/admin/quotations/${r.id}/finance`, { ...(driver && driver !== r.partner_id ? { partner_id: driver } : {}), driver_cost: Number(cost) }, "PATCH");
      toast.success(`${r.name}: saved${live != null ? `, profit ${money(live, r.currency)}` : ""}`); onChanged();
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  }
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <Link href={`/admin/quotations/${r.id}`} className="font-semibold text-slate-900 hover:underline">{r.name}</Link> <span className="text-xs text-slate-600">{day(r.trip_date)}</span>
        <p className="text-sm text-slate-600"><bdi>{r.pickup}</bdi> → <bdi>{r.dropoff}</bdi></p>
      </div>
      <p className="w-32 text-sm text-slate-700">{r.paid ? <>Paid <b>{money(r.paid, r.currency)}</b></> : <span className="text-amber-800">Payment not saved</span>}</p>
      {needs(r) ? (
        <form className="flex w-full flex-wrap items-end gap-2 sm:w-auto" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          {!r.driver_name && <span className="w-36"><Drivers drivers={drivers} value={driver} onChange={setDriver} /></span>}
          <span className="w-36"><input aria-label={`Paid to driver for ${r.name}`} className={field} type="number" min={0} placeholder="Paid to driver" value={cost} onChange={(e) => setCost(e.target.value)} /></span>
          {cost !== "" && <button className={primary} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : live != null ? `Save, profit ${live.toLocaleString("en-US")}` : "Save"}</button>}
        </form>
      ) : <p className="w-56 text-right text-sm text-slate-600">{r.driver_name ?? "Driver"} {money(r.driver_cost!, r.currency)} · <b className={p != null && p < 0 ? "text-rose-700" : "text-emerald-800"}>{p != null ? `Profit ${money(p, r.currency)}` : "Profit unknown"}</b></p>}
    </li>
  );
}
