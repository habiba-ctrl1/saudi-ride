"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ClipboardPaste, FileText, Send, CheckCircle2, Flag, Loader2, MessageCircle, Mail, Globe, X, Download, ExternalLink, AlertTriangle, Sparkles,
} from "lucide-react";
import type { DeskBoard, DeskCard, FinishRow } from "@/lib/ops/desk";
import type { QuoteTemplate } from "@/lib/ops/quote-template";
import type { LookupResult } from "@/lib/pricing/lookup";
import { QuoteTemplateEditor } from "@/components/admin/QuoteTemplateEditor";

type Driver = { id: string; name: string; phone: string | null; kind: "main" | "local"; default_share_pct: number };
type LastTemplate = { ref: string; template: Partial<QuoteTemplate> } | null;

async function postJson(url: string, method: string, body: unknown) {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j;
}

function DriverSelect({ drivers, value, onChange }: { drivers: Driver[]; value: string; onChange: (v: string) => void }) {
  return (
    <select className={field} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">— choose driver —</option>
      <optgroup label="Main drivers">{drivers.filter((d) => d.kind === "main").map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</optgroup>
      <optgroup label="Local drivers">{drivers.filter((d) => d.kind === "local").map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</optgroup>
    </select>
  );
}

// ── styles (same light/emerald system as the rest of the admin) ──────────────────────────────
const btn = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:opacity-40";
const primary = `${btn} bg-emerald-600 text-white shadow-sm hover:bg-emerald-700`;
const soft = `${btn} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const danger = `${btn} border border-rose-200 bg-white text-rose-600 hover:bg-rose-50`;
const field = "mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";
const lbl = "text-xs font-medium text-slate-500";

const money = (n: number | null, cur = "SAR") => (n == null ? "No price" : `${cur} ${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`);
const day = (d: string | null) => {
  if (!d) return "No date";
  const t = new Date(`${d.slice(0, 10)}T12:00:00`);
  return t.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" });
};

function Channel({ source }: { source: string }) {
  if (source === "email") return <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700"><Mail className="h-3 w-3" /> Email</span>;
  if (source === "whatsapp") return <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"><MessageCircle className="h-3 w-3" /> WhatsApp</span>;
  return <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600"><Globe className="h-3 w-3" /> Website</span>;
}

const STEPS = [
  { icon: ClipboardPaste, t: "Paste chat" },
  { icon: FileText, t: "Quotation PDF" },
  { icon: Send, t: "Send" },
  { icon: CheckCircle2, t: "Booking confirmed" },
  { icon: Flag, t: "Ride completed" },
];

// ── New enquiry → quotation ──────────────────────────────────────────────────────────────────
type Draft = {
  customer_name: string; customer_phone: string; customer_email: string; pickup: string; dropoff: string; trip_date: string; trip_time: string;
  trip_type: string; passengers: string; luggage: string; vehicle: string; price: string; est_cost: string; currency: string; payment: "cash" | "bank"; notes: string;
};
const EMPTY: Draft = {
  customer_name: "", customer_phone: "", customer_email: "", pickup: "", dropoff: "", trip_date: "", trip_time: "", trip_type: "one_way",
  passengers: "", luggage: "", vehicle: "", price: "", est_cost: "", currency: "SAR", payment: "cash", notes: "",
};

function NewEnquiry({ onCreated, lastTemplate }: { onCreated: (q: { id: string; ref: string; email: string }) => void; lastTemplate: LastTemplate }) {
  const lastIsBank = (lastTemplate?.template.paymentMethod ?? "").toLowerCase().includes("bank");
  const startTpl = (): Partial<QuoteTemplate> => ({ included: [...(lastTemplate?.template.included ?? [])], excluded: [...(lastTemplate?.template.excluded ?? [])], customTerms: [...(lastTemplate?.template.customTerms ?? [])] });
  const [tpl, setTpl] = useState<Partial<QuoteTemplate>>(startTpl);
  const [tplKey, setTplKey] = useState(0);
  const [tplSource, setTplSource] = useState<string | null>(lastTemplate ? `same as last quote ${lastTemplate.ref}` : null);
  const [pb, setPb] = useState<LookupResult | null>(null);
  const [pbBusy, setPbBusy] = useState(false);
  const [channel, setChannel] = useState<"whatsapp" | "email">("whatsapp");
  const [chat, setChat] = useState("");
  const [d, setD] = useState<Draft | null>(null);
  const [hints, setHints] = useState<string[]>([]);
  const [busy, setBusy] = useState<"read" | "create" | null>(null);
  const [err, setErr] = useState("");
  const set = (k: keyof Draft, v: string) => setD((x) => (x ? { ...x, [k]: v } : x));

  async function read() {
    setBusy("read"); setErr(""); setHints([]);
    try {
      const r = await fetch("/api/admin/leads/parse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: chat }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Could not read the text");
      const b = j.bookings?.[0] ?? {};
      const s = (v: unknown) => (v == null ? "" : String(v));
      setD({
        ...EMPTY,
        customer_name: s(b.customer_name), customer_phone: s(b.customer_phone), customer_email: s(b.customer_email),
        pickup: s(b.pickup), dropoff: s(b.dropoff), trip_date: s(b.trip_date), trip_time: s(b.trip_time), trip_type: s(b.trip_type) || "one_way",
        passengers: s(b.passengers), luggage: s(b.luggage), vehicle: s(b.vehicle),
        payment: lastIsBank ? "bank" : "cash",
        notes: [b.budget_text && `Budget said: ${b.budget_text}`, b.prior_quote_text && `Price mentioned: ${b.prior_quote_text}`, b.preferences].filter(Boolean).join("\n"),
      });
      if (b.pickup && b.dropoff) void checkPrice({ pickup: s(b.pickup), dropoff: s(b.dropoff), vehicle: s(b.vehicle), trip_type: s(b.trip_type) || "one_way" }, true);
      const h: string[] = [...(b.warnings ?? [])];
      if (b.missing?.length) h.push(`Not found in the text: ${(b.missing as string[]).join(", ")}`);
      if (j.bookings?.length > 1) h.push(`The text seems to have ${j.bookings.length} trips — this form shows the first one only.`);
      if (j.duplicates?.length) h.push(`This phone/email already exists: ${j.duplicates.map((x: { label: string }) => x.label).join(", ")}`);
      setHints(h);
    } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); } finally { setBusy(null); }
  }

  /** Pricing Book lookup. With `fill`, empty price / cost boxes are filled with the book's numbers (owner still checks). */
  async function checkPrice(x: { pickup: string; dropoff: string; vehicle: string; trip_type: string }, fill: boolean) {
    if (x.pickup.trim().length < 3 || x.dropoff.trim().length < 3) return;
    setPbBusy(true);
    try {
      const qs = new URLSearchParams({ pickup: x.pickup, drop: x.dropoff, vehicle: x.vehicle || "sedan", tripType: x.trip_type || "one_way" });
      const r = await fetch(`/api/admin/pricing/lookup?${qs}`);
      const j = await r.json().catch(() => ({}));
      const res: LookupResult | null = r.ok ? j.result : null;
      setPb(res);
      const rule = res?.rule;
      if (fill && rule) {
        const cost = rule.est_cost != null ? rule.est_cost + (rule.border_fee ?? 0) : null;
        setD((cur) => cur ? {
          ...cur,
          price: cur.price || (rule.final_approved_price != null ? String(rule.final_approved_price) : ""),
          est_cost: cur.est_cost || (cost != null ? String(cost) : ""),
        } : cur);
      }
    } finally { setPbBusy(false); }
  }

  async function create() {
    if (!d) return;
    setBusy("create"); setErr("");
    try {
      const r = await fetch("/api/admin/desk/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...d, channel, chat, template: tpl }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Could not create the quotation");
      onCreated({ id: j.id, ref: j.ref, email: d.customer_email.trim() });
      setChat(""); setD(null); setHints([]); setPb(null);
    } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); } finally { setBusy(null); }
  }

  const F = ({ k, label, type = "text", wide, req }: { k: keyof Draft; label: string; type?: string; wide?: boolean; req?: boolean }) => (
    <label className={wide ? "sm:col-span-2" : ""}>
      <span className={lbl}>{label}{req && <span className="text-rose-500"> *</span>}</span>
      <input type={type} className={`${field} ${req && d && !String(d[k]).trim() ? "border-amber-300 bg-amber-50/40" : ""}`} value={d ? String(d[k]) : ""} onChange={(e) => set(k, e.target.value)} />
    </label>
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900"><Sparkles className="h-4 w-4 text-emerald-600" /> New enquiry</h2>
        <div className="inline-flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
          {(["whatsapp", "email"] as const).map((c) => (
            <button key={c} onClick={() => setChannel(c)} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${channel === c ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>
              {c === "whatsapp" ? <MessageCircle className="h-4 w-4" /> : <Mail className="h-4 w-4" />} {c === "whatsapp" ? "Came on WhatsApp" : "Came by email"}
            </button>
          ))}
        </div>
      </div>

      {!d && (
        <>
          <textarea value={chat} onChange={(e) => setChat(e.target.value)} rows={6}
            placeholder={channel === "whatsapp" ? "Paste the WhatsApp chat here…" : "Paste the email here…"}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white" />
          <div className="mt-3 flex items-center gap-3">
            <button className={primary} disabled={!chat.trim() || busy !== null} onClick={read}>{busy === "read" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ClipboardPaste className="h-4 w-4" />} Read details</button>
            <button className="text-sm font-semibold text-slate-500 hover:text-slate-800" onClick={() => setD({ ...EMPTY, payment: lastIsBank ? "bank" : "cash" })}>or type them in</button>
          </div>
        </>
      )}

      {d && (
        <div className="space-y-4">
          {hints.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              {hints.map((h) => <p key={h} className="flex gap-1.5"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{h}</p>)}
            </div>
          )}
          <p className="text-xs text-slate-500">Check every field. Yellow = still empty. Nothing is sent to the customer at this step.</p>
          <div className="grid gap-3 sm:grid-cols-4">
            {F({ k: "customer_name", label: "Customer name", req: true })}
            {F({ k: "customer_phone", label: "Phone / WhatsApp", req: true })}
            {F({ k: "customer_email", label: "Email (for sending the PDF)", type: "email", wide: true })}
            {F({ k: "pickup", label: "Pickup", wide: true, req: true })}
            {F({ k: "dropoff", label: "Drop-off", wide: true, req: true })}
            {F({ k: "trip_date", label: "Date", type: "date", req: true })}
            {F({ k: "trip_time", label: "Pickup time", type: "time" })}
            <label><span className={lbl}>Trip type</span>
              <select className={field} value={d.trip_type} onChange={(e) => set("trip_type", e.target.value)}>
                {[["one_way", "One way"], ["round_trip", "Round trip"], ["airport_transfer", "Airport transfer"], ["hourly", "Hourly"], ["multi_day", "Multi-day"], ["event", "Event"]].map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </label>
            <label><span className={lbl}>Vehicle</span>
              <select className={field} value={d.vehicle} onChange={(e) => set("vehicle", e.target.value)}>
                {[["", "—"], ["sedan", "Sedan"], ["suv", "SUV"], ["van", "Van"], ["bus", "Bus / coaster"], ["limousine", "Limousine"]].map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </label>
            {F({ k: "passengers", label: "Passengers", type: "number" })}
            {F({ k: "luggage", label: "Luggage", wide: true })}
          </div>

          <div className="grid gap-3 rounded-xl bg-emerald-50/60 p-4 sm:grid-cols-4">
            <div className="sm:col-span-4 flex flex-wrap items-center gap-2 text-xs">
              <button type="button" className={`${soft} min-h-8 px-3 text-xs`} disabled={pbBusy} onClick={() => checkPrice(d, true)}>
                {pbBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Check Pricing Book
              </button>
              {pb && (pb.rule ? (
                <span className="text-slate-700">
                  Pricing Book: recommended <b>{money(pb.rule.final_approved_price)}</b>
                  {pb.rule.price_min != null ? <> · minimum {money(pb.rule.price_min)}</> : null}
                  {pb.rule.est_cost != null ? <> · driver cost about {money(pb.rule.est_cost + (pb.rule.border_fee ?? 0))}</> : null}
                </span>
              ) : <span className="text-amber-700">{pb.message}</span>)}
            </div>
            {F({ k: "price", label: "Price for customer", type: "number", req: true })}
            {F({ k: "est_cost", label: "Driver cost (expected)", type: "number" })}
            <label><span className={lbl}>Currency</span>
              <select className={field} value={d.currency} onChange={(e) => set("currency", e.target.value)}>{["SAR", "QAR", "AED", "KWD", "BHD", "USD"].map((c) => <option key={c}>{c}</option>)}</select>
            </label>
            <label className="sm:col-span-4"><span className={lbl}>Payment (prints on the PDF)</span>
              <div className="mt-1 flex gap-2">
                {(["cash", "bank"] as const).map((p) => (
                  <button key={p} type="button" onClick={() => setD({ ...d, payment: p })} className={`${btn} flex-1 border ${d.payment === p ? "border-emerald-500 bg-white text-emerald-700" : "border-slate-200 bg-white text-slate-500"}`}>
                    {p === "cash" ? "Cash to driver" : "Bank transfer"}
                  </button>
                ))}
              </div>
            </label>
          </div>

          {d.price && d.est_cost && (
            <p className={`text-sm font-semibold ${Number(d.price) - Number(d.est_cost) < 0 ? "text-rose-600" : "text-emerald-700"}`}>
              Expected profit: {d.currency} {(Number(d.price) - Number(d.est_cost)).toLocaleString("en-US")}
              {pb?.rule?.price_min != null && Number(d.price) < pb.rule.price_min ? <span className="ml-2 text-rose-600">· below the Pricing Book minimum</span> : null}
            </p>
          )}

          <QuoteTemplateEditor
            key={tplKey}
            initial={tpl}
            onChange={(t) => { setTpl(t); setTplSource("edited"); }}
            source={tplSource}
            hidePayment
            onCopyLast={lastTemplate ? () => { setTpl(startTpl()); setTplKey((k) => k + 1); setTplSource(`same as last quote ${lastTemplate.ref}`); } : undefined}
            onClear={() => { setTpl({}); setTplKey((k) => k + 1); setTplSource("standard"); }}
          />

          <label className="block"><span className={lbl}>Internal notes (not on the PDF)</span>
            <textarea className={`${field} h-20 py-2`} value={d.notes} onChange={(e) => set("notes", e.target.value)} />
          </label>

          {err && <p className="rounded-lg bg-rose-50 p-2 text-sm text-rose-700">{err}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <button className={primary} disabled={busy !== null} onClick={create}>{busy === "create" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />} Create quotation</button>
            <button className={soft} onClick={() => { setD(null); setHints([]); }}>Back</button>
          </div>
        </div>
      )}
      {!d && err && <p className="mt-3 rounded-lg bg-rose-50 p-2 text-sm text-rose-700">{err}</p>}
    </section>
  );
}

// ── Quotation preview → send ─────────────────────────────────────────────────────────────────
function Preview({ q: q0, onClose }: { q: { id: string; ref: string; email: string }; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState(q0);
  const [newEmail, setNewEmail] = useState("");
  async function saveEmail() {
    setBusy("email"); setErr("");
    try {
      await postJson(`/api/admin/quotations/${q.id}/contact`, "PATCH", { customer_email: newEmail.trim() });
      setQ({ ...q, email: newEmail.trim() });
    } catch (e) { setErr(e instanceof Error ? e.message : "Could not save the email"); } finally { setBusy(null); }
  }
  const [busy, setBusy] = useState<"email" | "wa" | null>(null);
  const [done, setDone] = useState<string>("");
  const [err, setErr] = useState("");
  const pdf = `/api/quotations/${q.id}/invoice?inline=1`;

  async function send(kind: "email" | "wa") {
    if (kind === "email" && !window.confirm(`Send quotation ${q.ref} as PDF to ${q.email}?`)) return;
    setBusy(kind); setErr("");
    try {
      const url = kind === "email" ? `/api/admin/quotations/${q.id}/send` : `/api/admin/quotations/${q.id}/whatsapp-sent`;
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ template: "quotation" }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Failed");
      setDone(kind === "email" ? `Sent to ${q.email}. A copy went to info@.` : "Marked as sent on WhatsApp.");
      router.refresh();
    } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); } finally { setBusy(null); }
  }

  return (
    <section className="rounded-2xl border-2 border-emerald-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Quotation {q.ref} is ready</h2>
          <p className="text-xs text-slate-500">Read it below. Nothing has been sent yet.</p>
        </div>
        <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close"><X className="h-5 w-5" /></button>
      </div>
      <iframe src={pdf} title={`Quotation ${q.ref}`} className="h-[70vh] w-full rounded-xl border border-slate-200 bg-slate-100" />
      {err && <p className="mt-3 rounded-lg bg-rose-50 p-2 text-sm text-rose-700">{err}</p>}
      {done ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> {done}</p>
          <button className={soft} onClick={onClose}>Done</button>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {q.email ? (
            <button className={primary} disabled={busy !== null} onClick={() => send("email")}>
              {busy === "email" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />} Send on email to {q.email}
            </button>
          ) : (
            <div className="flex w-full flex-wrap items-end gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
              <label className="min-w-[14rem] flex-1"><span className="text-xs font-semibold text-amber-800">No email on this quotation. Add the customer&apos;s email to send the PDF:</span>
                <input type="email" className={field} value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="client@email.com" />
              </label>
              <button className={primary} disabled={busy !== null || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim())} onClick={saveEmail}>
                {busy === "email" ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save email
              </button>
            </div>
          )}
          <a className={soft} href={`/api/quotations/${q.id}/invoice`}><Download className="h-4 w-4" /> Download PDF</a>
          <button className={soft} disabled={busy !== null} onClick={() => send("wa")}>{busy === "wa" ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />} I sent it on WhatsApp</button>
          <Link className="text-sm font-semibold text-slate-500 hover:text-slate-800" href={`/admin/quotations/${q.id}`}>Edit details</Link>
        </div>
      )}
    </section>
  );
}

// ── Board ────────────────────────────────────────────────────────────────────────────────────
function Card({ c, children }: { c: DeskCard; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link href={`/admin/quotations/${c.id}`} className="block truncate font-semibold text-slate-900 hover:text-emerald-700">{c.name}</Link>
          <p className="text-[11px] text-slate-400">{c.ref}</p>
        </div>
        <Channel source={c.source} />
      </div>
      <p className="mt-2 text-xs text-slate-600">{c.pickup} <span className="text-slate-400">→</span> {c.dropoff}</p>
      <div className="mt-2 flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">{day(c.trip_date)}{c.trip_time ? ` · ${c.trip_time}` : ""}</span>
        <span className="font-bold text-slate-900">{money(c.price, c.currency)}</span>
      </div>
      {children && <div className="mt-3 flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

function Column({ title, hint, tone, items, render }: { title: string; hint: string; tone: string; items: DeskCard[]; render: (c: DeskCard) => React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col rounded-2xl bg-slate-100/70 p-3">
      <div className="mb-3 px-1">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900"><span className={`h-2 w-2 rounded-full ${tone}`} />{title}<span className="ml-auto rounded-full bg-white px-2 text-xs text-slate-500">{items.length}</span></h3>
        <p className="text-[11px] text-slate-500">{hint}</p>
      </div>
      <div className="space-y-2">
        {items.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400">Nothing here</p> : items.map(render)}
      </div>
    </div>
  );
}

function CompleteForm({ c, drivers, onDone, onCancel }: { c: DeskCard; drivers: Driver[]; onDone: (msg: string) => void; onCancel: () => void }) {
  const [driver, setDriver] = useState("");
  const [cost, setCost] = useState("");
  const [amount, setAmount] = useState(c.price != null ? String(c.price) : "");
  const [method, setMethod] = useState("Cash");
  const [send, setSend] = useState(Boolean(c.email));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function go() {
    setBusy(true); setErr("");
    try {
      const r = await fetch(`/api/admin/desk/${c.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "complete", amount: Number(amount), method, sendReceipt: send }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Failed");
      let books = "";
      if (driver || cost !== "") {
        try {
          await postJson(`/api/admin/quotations/${c.id}/finance`, "PATCH", { ...(driver ? { partner_id: driver } : {}), ...(cost !== "" ? { driver_cost: Number(cost) } : {}) });
          books = cost !== "" ? ` Profit: ${c.currency} ${(Number(amount) - Number(cost)).toLocaleString("en-US")}.` : " Driver saved.";
        } catch (e) { books = ` Driver/cost not saved: ${e instanceof Error ? e.message : "error"}.`; }
      }
      onDone((j.receipt === "sent" ? `${c.name}: completed. Receipt + review link emailed to ${j.recipient}.`
        : j.receipt === "failed" ? `${c.name}: completed, but the receipt email failed (${j.error}). Open the booking to retry.`
        : j.receipt === "no_email" ? `${c.name}: completed. No email on file, so no receipt was sent.`
        : `${c.name}: completed. No receipt sent.`) + books);
    } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); } finally { setBusy(false); }
  }
  return (
    <div className="mt-3 w-full space-y-2 rounded-xl bg-emerald-50 p-3">
      <div className="grid grid-cols-2 gap-2">
        <label><span className={lbl}>Customer paid ({c.currency})</span><input className={field} type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <label><span className={lbl}>How</span>
          <select className={field} value={method} onChange={(e) => setMethod(e.target.value)}>{["Cash", "Bank transfer", "Card", "Other"].map((m) => <option key={m}>{m}</option>)}</select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label><span className={lbl}>Driver (optional)</span><DriverSelect drivers={drivers} value={driver} onChange={setDriver} /></label>
        <label><span className={lbl}>Driver cost (optional)</span><input className={field} type="number" min={0} value={cost} onChange={(e) => setCost(e.target.value)} /></label>
      </div>
      {cost !== "" && amount && <p className={`text-xs font-semibold ${Number(amount) - Number(cost) < 0 ? "text-rose-600" : "text-emerald-700"}`}>Profit on this ride: {c.currency} {(Number(amount) - Number(cost)).toLocaleString("en-US")}</p>}
      <label className="flex items-center gap-2 text-xs text-slate-700">
        <input type="checkbox" checked={send} disabled={!c.email} onChange={(e) => setSend(e.target.checked)} />
        {c.email ? <>Email the receipt + Trustpilot review link to <b>{c.email}</b></> : "No email on file — receipt can't be emailed"}
      </label>
      {err && <p className="text-xs text-rose-700">{err}</p>}
      <div className="flex gap-2">
        <button className={primary} disabled={busy || !amount} onClick={go}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flag className="h-4 w-4" />} Confirm completed</button>
        <button className={soft} onClick={onCancel}>Back</button>
      </div>
    </div>
  );
}

/** Completed ride with driver or driver cost missing: fill them in one line and see the profit. */
function FinishRowForm({ r, drivers, onSaved }: { r: FinishRow; drivers: Driver[]; onSaved: (msg: string) => void }) {
  const [driver, setDriver] = useState(r.partner_id ?? "");
  const [cost, setCost] = useState(r.driver_cost != null ? String(r.driver_cost) : "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const paid = r.paid;
  const profit = paid != null && cost !== "" ? paid - Number(cost) : null;
  async function save() {
    setBusy(true); setErr("");
    try {
      await postJson(`/api/admin/quotations/${r.id}/finance`, "PATCH", { ...(driver && driver !== r.partner_id ? { partner_id: driver } : {}), ...(cost !== "" ? { driver_cost: Number(cost) } : {}) });
      onSaved(`${r.name}: saved.${profit != null ? ` Profit ${r.currency} ${profit.toLocaleString("en-US")}.` : ""}`);
    } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); } finally { setBusy(false); }
  }
  return (
    <tr className="border-t border-slate-100 align-top">
      <td className="p-2 whitespace-nowrap text-xs"><div className="font-semibold text-slate-900">{day(r.trip_date)}</div><div className="text-slate-400">{r.ref}</div></td>
      <td className="p-2 text-xs"><Link className="font-semibold text-slate-900 hover:text-emerald-700" href={`/admin/quotations/${r.id}`}>{r.name}</Link><div className="text-slate-500">{r.pickup} → {r.dropoff}</div></td>
      <td className="p-2 whitespace-nowrap text-xs">{paid != null ? money(paid, r.currency) : <span className="text-amber-700">not recorded</span>}</td>
      <td className="p-2 min-w-[11rem]">{r.partner_id || !r.driver_name ? <DriverSelect drivers={drivers} value={driver} onChange={setDriver} /> : <span className="text-xs text-slate-700">{r.driver_name}</span>}</td>
      <td className="p-2 w-28"><input className={field} type="number" min={0} placeholder="cost" value={cost} onChange={(e) => setCost(e.target.value)} /></td>
      <td className={`p-2 whitespace-nowrap text-xs font-bold ${profit == null ? "text-slate-400" : profit < 0 ? "text-rose-600" : "text-emerald-700"}`}>{profit == null ? "—" : `${r.currency} ${profit.toLocaleString("en-US")}`}</td>
      <td className="p-2"><button className={`${primary} min-h-9 px-3 text-xs`} disabled={busy || (!driver && cost === "")} onClick={save}>{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save"}</button>{err && <div className="mt-1 text-xs text-rose-600">{err}</div>}</td>
    </tr>
  );
}

export default function DeskClient({ board, drivers, lastTemplate }: { board: DeskBoard; drivers: Driver[]; lastTemplate: LastTemplate }) {
  const router = useRouter();
  const [created, setCreated] = useState<{ id: string; ref: string; email: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [completing, setCompleting] = useState<string | null>(null);
  const [flash, setFlash] = useState("");

  async function emailQuote(c: DeskCard) {
    if (!window.confirm(`Email quotation ${c.ref} (PDF) to ${c.email}?`)) return;
    setBusy(c.id + "mail");
    try {
      await postJson(`/api/admin/quotations/${c.id}/send`, "POST", { template: "quotation" });
      setFlash(`${c.name}: quotation emailed to ${c.email}. A copy went to info@.`);
      router.refresh();
    } catch (e) { setFlash(`${c.name}: email failed — ${e instanceof Error ? e.message : "unknown error"}. Check Email check in the menu.`); } finally { setBusy(null); }
  }

  async function act(c: DeskCard, action: "confirm" | "cancel" | "lost") {
    const ask = action === "confirm" ? `${c.name} confirmed the booking?` : action === "lost" ? `Mark ${c.name} as lost (did not book)?` : `Cancel ${c.name}'s ride? No email is sent.`;
    if (!window.confirm(ask)) return;
    setBusy(c.id + action);
    try {
      const r = await fetch(`/api/admin/desk/${c.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Failed");
      setFlash(action === "confirm" ? `${c.name}: booking confirmed.` : action === "lost" ? `${c.name}: marked lost.` : `${c.name}: cancelled.`);
      router.refresh();
    } catch (e) { setFlash(e instanceof Error ? e.message : "Failed"); } finally { setBusy(null); }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Ride Desk</h1>
        <p className="text-sm text-slate-500">Every ride follows the same five steps. Work from left to right.</p>
        <ol className="mt-4 grid grid-cols-5 gap-2">
          {STEPS.map((s, i) => (
            <li key={s.t} className="flex flex-col items-center gap-1 rounded-xl bg-white p-2 text-center shadow-sm ring-1 ring-slate-200 sm:flex-row sm:text-left">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">{i + 1}</span>
              <span className="text-[11px] font-semibold text-slate-700 sm:text-xs">{s.t}</span>
            </li>
          ))}
        </ol>
      </div>

      {flash && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">
          {flash}<button onClick={() => setFlash("")} aria-label="Dismiss"><X className="h-4 w-4" /></button>
        </div>
      )}

      {created ? <Preview q={created} onClose={() => { setCreated(null); router.refresh(); }} /> : <NewEnquiry lastTemplate={lastTemplate} onCreated={(q) => { setCreated(q); router.refresh(); }} />}

      <div className="grid gap-4 lg:grid-cols-3">
        <Column title="Waiting for customer" hint="Quotation made. Has the customer said yes?" tone="bg-amber-400" items={board.quoted} render={(c) => (
          <Card key={c.id} c={c}>
            {!c.sent_at && (c.email
              ? <button className={`${soft} min-h-9 w-full px-3 text-xs`} disabled={busy !== null || c.price == null} onClick={() => emailQuote(c)}>{busy === c.id + "mail" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />} Not sent yet · Email quotation</button>
              : <span className="w-full text-[11px] font-semibold text-amber-700">Not sent yet · no email · <Link className="underline" href={`/admin/quotations/${c.id}`}>add email</Link> or send on WhatsApp</span>)}
            <button className={`${primary} min-h-9 flex-1 px-3 text-xs`} disabled={busy !== null || c.price == null} onClick={() => act(c, "confirm")}>{busy === c.id + "confirm" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} Booking confirmed</button>
            <button className={`${soft} min-h-9 px-3 text-xs`} disabled={busy !== null} onClick={() => act(c, "lost")}>Lost</button>
          </Card>
        )} />

        <Column title="Ride day — mark completed" hint="Today's or past rides that are still open." tone="bg-rose-500" items={board.toComplete} render={(c) => (
          <Card key={c.id} c={c}>
            {completing === c.id ? (
              <CompleteForm c={c} drivers={drivers} onCancel={() => setCompleting(null)} onDone={(m) => { setCompleting(null); setFlash(m); router.refresh(); }} />
            ) : (
              <>
                <button className={`${primary} min-h-9 flex-1 px-3 text-xs`} onClick={() => setCompleting(c.id)}><Flag className="h-3.5 w-3.5" /> Ride completed</button>
                <button className={`${danger} min-h-9 px-3 text-xs`} disabled={busy !== null} onClick={() => act(c, "cancel")}>Cancelled</button>
              </>
            )}
          </Card>
        )} />

        <Column title="Upcoming rides" hint="Confirmed. Nothing to do until ride day." tone="bg-emerald-500" items={board.upcoming} render={(c) => (
          <Card key={c.id} c={c}>
            <button className={`${danger} min-h-9 px-3 text-xs`} disabled={busy !== null} onClick={() => act(c, "cancel")}>Cancelled</button>
          </Card>
        )} />
      </div>

      {board.toFinish.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-white p-4 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900">Finish past rides <span className="ml-1 rounded-full bg-amber-100 px-2 text-xs text-amber-800">{board.toFinish.length}</span></h3>
          <p className="mb-3 text-xs text-slate-500">These rides are completed but the driver or the driver cost is missing, so the profit is unknown. Choose the driver, type what you paid them, press Save.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-slate-400"><tr><th className="p-2">Date</th><th className="p-2">Client / route</th><th className="p-2">Customer paid</th><th className="p-2">Driver</th><th className="p-2">Driver cost</th><th className="p-2">Profit</th><th className="p-2" /></tr></thead>
              <tbody>{board.toFinish.map((r) => <FinishRowForm key={r.id} r={r} drivers={drivers} onSaved={(m) => { setFlash(m); router.refresh(); }} />)}</tbody>
            </table>
          </div>
        </section>
      )}

      <section>
        <h3 className="mb-2 text-sm font-bold text-slate-900">Recently completed</h3>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {board.done.map((c) => (
            <Link key={c.id} href={`/admin/quotations/${c.id}`} className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-sm hover:border-emerald-300">
              <div className="flex items-center justify-between gap-2"><span className="truncate font-semibold text-slate-900">{c.name}</span><Channel source={c.source} /></div>
              <p className="mt-1 text-slate-500">{day(c.trip_date)} · {money(c.price, c.currency)}</p>
              <p className={`mt-1 font-semibold ${c.receipt_sent_at ? "text-emerald-700" : "text-slate-400"}`}>{c.receipt_sent_at ? "✓ Receipt + review link sent" : "No receipt sent"}</p>
            </Link>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-400">Need something else (driver, costs, invoices)? Click a name to open the full booking. <Link href="/admin/quotations" className="inline-flex items-center gap-1 underline">All bookings <ExternalLink className="h-3 w-3" /></Link></p>
      </section>
    </div>
  );
}
