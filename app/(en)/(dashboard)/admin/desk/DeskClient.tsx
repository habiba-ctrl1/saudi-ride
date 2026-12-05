"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ClipboardPaste, FileText, Send, CheckCircle2, Flag, Loader2, MessageCircle, Mail, Globe, X, Download, ExternalLink, AlertTriangle, Sparkles,
} from "lucide-react";
import type { DeskBoard, DeskCard } from "@/lib/ops/desk";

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
  trip_type: string; passengers: string; luggage: string; vehicle: string; price: string; currency: string; payment: "cash" | "bank"; notes: string;
};
const EMPTY: Draft = {
  customer_name: "", customer_phone: "", customer_email: "", pickup: "", dropoff: "", trip_date: "", trip_time: "", trip_type: "one_way",
  passengers: "", luggage: "", vehicle: "", price: "", currency: "SAR", payment: "cash", notes: "",
};

function NewEnquiry({ onCreated }: { onCreated: (q: { id: string; ref: string; email: string }) => void }) {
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
        notes: [b.budget_text && `Budget said: ${b.budget_text}`, b.prior_quote_text && `Price mentioned: ${b.prior_quote_text}`, b.preferences].filter(Boolean).join("\n"),
      });
      const h: string[] = [...(b.warnings ?? [])];
      if (b.missing?.length) h.push(`Not found in the text: ${(b.missing as string[]).join(", ")}`);
      if (j.bookings?.length > 1) h.push(`The text seems to have ${j.bookings.length} trips — this form shows the first one only.`);
      if (j.duplicates?.length) h.push(`This phone/email already exists: ${j.duplicates.map((x: { label: string }) => x.label).join(", ")}`);
      setHints(h);
    } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); } finally { setBusy(null); }
  }

  async function create() {
    if (!d) return;
    setBusy("create"); setErr("");
    try {
      const r = await fetch("/api/admin/desk/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...d, channel, chat }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Could not create the quotation");
      onCreated({ id: j.id, ref: j.ref, email: d.customer_email.trim() });
      setChat(""); setD(null); setHints([]);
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
            <button className="text-sm font-semibold text-slate-500 hover:text-slate-800" onClick={() => setD({ ...EMPTY })}>or type them in</button>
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
            {F({ k: "price", label: "Price", type: "number", req: true })}
            <label><span className={lbl}>Currency</span>
              <select className={field} value={d.currency} onChange={(e) => set("currency", e.target.value)}>{["SAR", "QAR", "AED", "KWD", "BHD", "USD"].map((c) => <option key={c}>{c}</option>)}</select>
            </label>
            <label className="sm:col-span-2"><span className={lbl}>Payment</span>
              <div className="mt-1 flex gap-2">
                {(["cash", "bank"] as const).map((p) => (
                  <button key={p} type="button" onClick={() => setD({ ...d, payment: p })} className={`${btn} flex-1 border ${d.payment === p ? "border-emerald-500 bg-white text-emerald-700" : "border-slate-200 bg-white text-slate-500"}`}>
                    {p === "cash" ? "Cash to driver" : "Bank transfer"}
                  </button>
                ))}
              </div>
            </label>
          </div>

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
function Preview({ q, onClose }: { q: { id: string; ref: string; email: string }; onClose: () => void }) {
  const router = useRouter();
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
          <button className={primary} disabled={!q.email || busy !== null} title={q.email ? "" : "No email on this quotation"} onClick={() => send("email")}>
            {busy === "email" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />} {q.email ? "Send on email" : "No email — can't send"}
          </button>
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

function CompleteForm({ c, onDone, onCancel }: { c: DeskCard; onDone: (msg: string) => void; onCancel: () => void }) {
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
      onDone(j.receipt === "sent" ? `${c.name}: completed. Receipt + review link emailed to ${j.recipient}.`
        : j.receipt === "failed" ? `${c.name}: completed, but the receipt email failed (${j.error}). Open the booking to retry.`
        : j.receipt === "no_email" ? `${c.name}: completed. No email on file, so no receipt was sent.`
        : `${c.name}: completed. No receipt sent.`);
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

export default function DeskClient({ board }: { board: DeskBoard }) {
  const router = useRouter();
  const [created, setCreated] = useState<{ id: string; ref: string; email: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [completing, setCompleting] = useState<string | null>(null);
  const [flash, setFlash] = useState("");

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

      {created ? <Preview q={created} onClose={() => { setCreated(null); router.refresh(); }} /> : <NewEnquiry onCreated={(q) => { setCreated(q); router.refresh(); }} />}

      <div className="grid gap-4 lg:grid-cols-3">
        <Column title="Waiting for customer" hint="Quotation made. Has the customer said yes?" tone="bg-amber-400" items={board.quoted} render={(c) => (
          <Card key={c.id} c={c}>
            {!c.sent_at && <span className="w-full text-[11px] font-semibold text-amber-700">Not sent yet · <Link className="underline" href={`/admin/quotations/${c.id}`}>send</Link></span>}
            <button className={`${primary} min-h-9 flex-1 px-3 text-xs`} disabled={busy !== null || c.price == null} onClick={() => act(c, "confirm")}>{busy === c.id + "confirm" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} Booking confirmed</button>
            <button className={`${soft} min-h-9 px-3 text-xs`} disabled={busy !== null} onClick={() => act(c, "lost")}>Lost</button>
          </Card>
        )} />

        <Column title="Ride day — mark completed" hint="Today's or past rides that are still open." tone="bg-rose-500" items={board.toComplete} render={(c) => (
          <Card key={c.id} c={c}>
            {completing === c.id ? (
              <CompleteForm c={c} onCancel={() => setCompleting(null)} onDone={(m) => { setCompleting(null); setFlash(m); router.refresh(); }} />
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
