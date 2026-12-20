"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarClock, MessageCircle, Copy, Check, Send, X, Plus, Trash2, Search, Users, Luggage, Car, Clock, AlertTriangle, Phone, Mail,
  Globe, HelpCircle, BellRing, CheckCircle2, Hourglass, Sparkles, BookOpen, ExternalLink, Loader2,
} from "lucide-react";
import type { UpcomingLead, Stage } from "@/lib/ops/upcoming";
import {
  VEHICLE_CHOICES, buildAskInfoMessage, buildNudgeMessage, buildQuoteMessage, guessLang, vehicleKey, waLinkTo, type MsgLang, type PriceOption,
} from "@/lib/ops/upcoming-message";

// ── styles (same light/emerald system as Ride Desk) ─────────────────────────────────────────
const btn = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition disabled:opacity-40";
const primary = `${btn} bg-emerald-600 text-white shadow-sm hover:bg-emerald-700`;
const wa = `${btn} bg-[#25D366] text-white shadow-sm hover:brightness-95`;
const soft = `${btn} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const ghostDanger = `${btn} text-rose-600 hover:bg-rose-50`;
const field = "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

const SOURCE: Record<string, { label: string; tone: string; icon: typeof Globe }> = {
  website_form: { label: "Website form", tone: "bg-slate-100 text-slate-700", icon: Globe },
  website_quote: { label: "Website calculator", tone: "bg-slate-100 text-slate-700", icon: Globe },
  website_request: { label: "Quote form", tone: "bg-slate-100 text-slate-700", icon: Globe },
  website_booking: { label: "/book form", tone: "bg-slate-100 text-slate-700", icon: Globe },
  contact_form: { label: "Contact form", tone: "bg-slate-100 text-slate-700", icon: Globe },
  whatsapp_paste: { label: "WhatsApp", tone: "bg-emerald-50 text-emerald-700", icon: MessageCircle },
  email: { label: "Email", tone: "bg-sky-50 text-sky-700", icon: Mail },
  manual: { label: "Manual", tone: "bg-violet-50 text-violet-700", icon: Plus },
};

const STAGE: Record<Stage, { label: string; tone: string; icon: typeof Hourglass }> = {
  pending: { label: "Price not sent", tone: "bg-amber-50 text-amber-800 ring-amber-200", icon: Hourglass },
  sent: { label: "Price sent · waiting", tone: "bg-sky-50 text-sky-800 ring-sky-200", icon: Send },
  confirmed: { label: "Confirmed ride", tone: "bg-emerald-50 text-emerald-800 ring-emerald-200", icon: CheckCircle2 },
};

function ago(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

function dayLabel(d: string | null, today: string) {
  if (!d) return { title: "Date not given yet", sub: "Recent enquiries without a travel date — ask for it" };
  const diff = Math.round((new Date(`${d}T12:00:00Z`).getTime() - new Date(`${today}T12:00:00Z`).getTime()) / 86400000);
  const pretty = new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  if (diff === 0) return { title: `Today · ${pretty}`, sub: "" };
  if (diff === 1) return { title: `Tomorrow · ${pretty}`, sub: "" };
  return { title: pretty, sub: `in ${diff} days` };
}

async function post(url: string, body: unknown) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j;
}

function CopyBtn({ text, label = "Copy", className = soft }: { text: string; label?: string; className?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className={className} onClick={async () => { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); }}>
      {ok ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {ok ? "Copied" : label}
    </button>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────────────────────
type Tab = Stage | "all";

export default function UpcomingClient({ rows, today, syncError }: { rows: UpcomingLead[]; today: string; syncError: string | null }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("pending");
  const [q, setQ] = useState("");
  const [compose, setCompose] = useState<UpcomingLead | null>(null);
  const [quick, setQuick] = useState<{ lead: UpcomingLead; kind: "ask" | "nudge" } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c = { pending: 0, sent: 0, confirmed: 0, urgent: 0, week: 0 };
    for (const r of rows) {
      c[r.stage]++;
      if (r.stage === "pending" && r.days_left != null && r.days_left <= 1) c.urgent++;
      if (r.days_left != null && r.days_left <= 7) c.week++;
    }
    return c;
  }, [rows]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter((r) => (tab === "all" || r.stage === tab) && (!s || [r.customer_name, r.customer_phone, r.customer_email, r.pickup, r.dropoff, r.reference].some((v) => (v ?? "").toLowerCase().includes(s))));
  }, [rows, tab, q]);

  const groups = useMemo(() => {
    const m = new Map<string, UpcomingLead[]>();
    for (const r of shown) {
      const k = r.trip_date ?? "zzzz";
      m.set(k, [...(m.get(k) ?? []), r]);
    }
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [shown]);

  async function act(lead: UpcomingLead, action: string) {
    if (action === "lost" && !confirm(`Mark ${lead.customer_name ?? "this lead"} as not interested? It will leave this board (data is kept for marketing).`)) return;
    setBusy(lead.id + action); setErr(null);
    try { await post(`/api/admin/upcoming/${lead.id}`, { action }); router.refresh(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(null); }
  }

  const TABS: { k: Tab; label: string; n: number }[] = [
    { k: "pending", label: "Price not sent", n: counts.pending },
    { k: "sent", label: "Price sent · waiting", n: counts.sent },
    { k: "confirmed", label: "Confirmed rides", n: counts.confirmed },
    { k: "all", label: "All", n: rows.length },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      {/* Header */}
      <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-700 via-emerald-600 to-emerald-500 p-5 text-white shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-yellow-300"><CalendarClock className="h-4 w-4" /> Upcoming leads</p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Who is travelling next — and who still needs a price</h1>
            <p className="mt-1 max-w-2xl text-sm text-emerald-50">Every enquiry with a travel date from today onwards (website forms, /book, contact form, WhatsApp paste, email). Past dates move to the <Link href="/admin/marketing" className="font-semibold text-yellow-200 underline">Marketing list</Link> automatically.</p>
          </div>
          <Link href="/admin/desk" className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 text-sm font-semibold backdrop-blur hover:bg-white/20"><Plus className="h-4 w-4" /> Paste a new WhatsApp chat</Link>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { n: counts.pending, t: "Price not sent", s: counts.urgent ? `${counts.urgent} travel today/tomorrow` : "none urgent", hot: counts.urgent > 0 },
            { n: counts.sent, t: "Waiting for reply", s: "price already sent" },
            { n: counts.confirmed, t: "Confirmed upcoming", s: "booked rides" },
            { n: counts.week, t: "Next 7 days", s: "all enquiries" },
          ].map((k) => (
            <div key={k.t} className={`rounded-xl px-4 py-3 ${k.hot ? "bg-rose-500/90" : "bg-white/10"}`}>
              <div className="text-2xl font-bold">{k.n}</div>
              <div className="text-xs font-semibold">{k.t}</div>
              <div className="text-[11px] text-emerald-50/90">{k.s}</div>
            </div>
          ))}
        </div>
      </div>

      {syncError && <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">Website sync had a problem ({syncError}). Older data is still shown — reload in a minute.</p>}
      {err && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">{err}</p>}

      {/* Tabs + search */}
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <button key={t.k} onClick={() => setTab(t.k)}
            className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition ${tab === t.k ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-600 hover:text-slate-900"}`}>
            {t.label} <span className={`ml-1 rounded-full px-1.5 text-xs ${tab === t.k ? "bg-white/20" : "bg-slate-100"}`}>{t.n}</span>
          </button>
        ))}
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className={`${field} pl-9`} placeholder="Name, phone, city…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {!groups.length && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          <Sparkles className="mx-auto mb-2 h-6 w-6 text-emerald-500" />
          {tab === "pending" ? "Every upcoming enquiry already has a price. Nice." : "Nothing here."}
        </div>
      )}

      {groups.map(([d, list]) => {
        const lbl = dayLabel(d === "zzzz" ? null : d, today);
        return (
          <section key={d} className="space-y-3">
            <div className="sticky top-0 z-10 -mx-1 flex items-baseline gap-2 bg-slate-50/95 px-1 py-1.5 backdrop-blur">
              <h2 className="text-sm font-bold text-slate-900">{lbl.title}</h2>
              {lbl.sub && <span className="text-xs text-slate-500">{lbl.sub}</span>}
              <span className="text-xs text-slate-400">· {list.length}</span>
            </div>
            {list.map((r) => <LeadCard key={r.id} r={r} busy={busy} onCompose={() => setCompose(r)} onQuick={(kind) => setQuick({ lead: r, kind })} onAct={(a) => act(r, a)} />)}
          </section>
        );
      })}

      {compose && <Composer lead={compose} onClose={() => setCompose(null)} onSaved={() => { setCompose(null); router.refresh(); }} />}
      {quick && <QuickMessage lead={quick.lead} kind={quick.kind} onClose={() => setQuick(null)} onDone={() => { setQuick(null); router.refresh(); }} />}
    </div>
  );
}

// ── One lead card ─────────────────────────────────────────────────────────────────────────────
function LeadCard({ r, busy, onCompose, onQuick, onAct }: { r: UpcomingLead; busy: string | null; onCompose: () => void; onQuick: (k: "ask" | "nudge") => void; onAct: (a: string) => void }) {
  const src = SOURCE[r.source] ?? SOURCE.manual;
  const st = STAGE[r.stage];
  const urgent = r.stage === "pending" && r.days_left != null && r.days_left <= 1;
  const missing = r.missing.filter((m) => !["name"].includes(m));
  const SrcIcon = src.icon;
  const StIcon = st.icon;
  return (
    <article className={`rounded-2xl border bg-white p-4 shadow-sm transition hover:shadow-md sm:p-5 ${urgent ? "border-rose-300 ring-1 ring-rose-200" : "border-slate-200"}`}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        {/* time column */}
        <div className="flex shrink-0 items-center gap-3 lg:w-24 lg:flex-col lg:items-start lg:gap-1">
          <div className="text-xl font-bold tabular-nums text-slate-900">{r.trip_time ? r.trip_time.slice(0, 5) : "--:--"}</div>
          {urgent && <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white"><AlertTriangle className="h-3 w-3" /> Urgent</span>}
        </div>

        {/* details */}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-slate-900">{r.customer_name || "No name"}</h3>
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${src.tone}`}><SrcIcon className="h-3 w-3" /> {src.label}</span>
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${st.tone}`}><StIcon className="h-3 w-3" /> {st.label}</span>
            <span className="text-[11px] text-slate-400">{r.reference} · received {ago(r.received_at)}</span>
            {r.other_refs.length > 0 && <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700" title={r.other_refs.join(", ")}>+{r.other_refs.length} more enquir{r.other_refs.length > 1 ? "ies" : "y"} same number</span>}
          </div>

          <p className="text-sm font-medium text-slate-800">
            {r.pickup || <span className="text-amber-700">pickup?</span>} <span className="text-slate-400">→</span> {r.dropoff || <span className="text-amber-700">drop-off?</span>}
          </p>

          <div className="flex flex-wrap gap-1.5 text-xs text-slate-600">
            {r.passengers != null && <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1"><Users className="h-3.5 w-3.5" /> {r.passengers} pax</span>}
            {r.luggage && <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1"><Luggage className="h-3.5 w-3.5" /> {r.luggage}</span>}
            {r.vehicle && <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1"><Car className="h-3.5 w-3.5" /> {r.vehicle}</span>}
            {r.trip_type && <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1"><Clock className="h-3.5 w-3.5" /> {r.trip_type.replace(/_/g, " ")}</span>}
            {missing.map((m) => <span key={m} className="rounded-lg bg-amber-50 px-2 py-1 font-semibold text-amber-800">missing: {m}</span>)}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            {r.customer_phone ? <span className="inline-flex items-center gap-1.5 font-mono text-slate-800"><Phone className="h-3.5 w-3.5 text-slate-400" /> {r.customer_phone}</span> : <span className="text-rose-600">No phone</span>}
            {r.customer_email && <a href={`mailto:${r.customer_email}`} className="inline-flex items-center gap-1.5 text-slate-600 hover:text-emerald-700"><Mail className="h-3.5 w-3.5 text-slate-400" /> {r.customer_email}</a>}
          </div>

          {r.price_line && <p className="rounded-lg bg-sky-50 px-3 py-1.5 text-xs text-sky-900"><b>Price sent:</b> {r.price_line}{r.sent_at ? ` · ${ago(r.sent_at)}` : ""}{r.nudged_at ? ` · followed up ${ago(r.nudged_at)}` : ""}</p>}
          {(r.notes || r.raw_text) && (
            <details className="text-xs text-slate-500">
              <summary className="cursor-pointer select-none font-semibold text-slate-600">Customer message / notes</summary>
              <p className="mt-1 whitespace-pre-wrap rounded-lg bg-slate-50 p-2">{[r.raw_text, r.notes].filter(Boolean).join("\n\n")}</p>
            </details>
          )}
        </div>

        {/* actions */}
        <div className="flex shrink-0 flex-wrap gap-2 lg:w-52 lg:flex-col">
          {r.customer_phone && (
            <a href={waLinkTo(r.customer_phone)} target="_blank" rel="noreferrer" className={soft} title="Open the chat to see if a price already went">
              <MessageCircle className="h-4 w-4 text-[#25D366]" /> Check chat
            </a>
          )}
          {r.stage === "pending" && (
            <>
              <button className={primary} onClick={onCompose}><Send className="h-4 w-4" /> Send price</button>
              {(missing.length > 0 || !r.trip_date) && r.customer_phone && <button className={soft} onClick={() => onQuick("ask")}><HelpCircle className="h-4 w-4" /> Ask missing info</button>}
            </>
          )}
          {r.stage === "sent" && (
            <>
              {r.customer_phone && <button className={primary} onClick={() => onQuick("nudge")}><BellRing className="h-4 w-4" /> Follow-up message</button>}
              {r.kind === "lead" && <button className={soft} onClick={onCompose}><Send className="h-4 w-4" /> New / revised price</button>}
            </>
          )}
          {r.kind === "booking" && r.booking_id ? (
            <Link href={`/admin/quotations/${r.booking_id}`} className={soft}><ExternalLink className="h-4 w-4" /> Open {r.reference}</Link>
          ) : (
            <>
              {(r.m_quote_ref || r.quote_reference) && r.stage === "confirmed" && (
                <Link href={`/admin/quotations?q=${encodeURIComponent(r.m_quote_ref || r.quote_reference || "")}`} className={soft}><ExternalLink className="h-4 w-4" /> {r.m_quote_ref || r.quote_reference}</Link>
              )}
              <Link href={`/admin/leads/${r.id}`} className={soft}>Open lead</Link>
            </>
          )}
          {r.stage !== "confirmed" && r.kind === "lead" && (
            <button className={ghostDanger} disabled={busy === r.id + "lost"} onClick={() => onAct("lost")}>
              {busy === r.id + "lost" ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />} Not interested
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

// ── Quote composer ────────────────────────────────────────────────────────────────────────────
type Suggestion = { label: string; price: number; note: string };
const PB_LABEL: Record<string, string> = { Sedan: "Sedan", "GMC/SUV": "SUV", Staria: "Van" };

function Composer({ lead, onClose, onSaved }: { lead: UpcomingLead; onClose: () => void; onSaved: () => void }) {
  const [lang, setLang] = useState<MsgLang>(guessLang(lead.language, lead.customer_name));
  const [currency, setCurrency] = useState("SAR");
  const reqKey = vehicleKey(lead.vehicle);
  const label = (k: string) => VEHICLE_CHOICES.find((v) => v.key === k)?.[lang] ?? k;
  const [opts, setOpts] = useState<{ key: string; label: string; price: string }[]>(() => [{ key: reqKey ?? "sedan", label: "", price: "" }]);
  const [note, setNote] = useState("");
  const [edited, setEdited] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sugg, setSugg] = useState<Suggestion[] | null>(null);
  const [history, setHistory] = useState<string[]>([]);

  const options: PriceOption[] = opts.map((o) => ({ label: o.key === "custom" ? o.label : label(o.key), price: Number(o.price) })).filter((o) => o.label && o.price > 0);
  const auto = buildQuoteMessage(lead, options, currency, lang, note);
  const msg = edited ?? auto;

  // Pricing Book: what we normally charge on this route (read-only hint, never auto-applied)
  useEffect(() => {
    if (!lead.pickup || !lead.dropoff) { setSugg([]); return; }
    const p = new URLSearchParams({ pickup: lead.pickup, drop: lead.dropoff });
    if (lead.trip_type) p.set("tripType", /round|return/i.test(lead.trip_type) ? "round_trip" : "one_way");
    fetch(`/api/admin/pricing/lookup?${p}`).then((r) => r.json()).then((j) => {
      const res = j?.result;
      const out: Suggestion[] = [];
      const rules = [res?.rule, ...(res?.alternatives ?? [])].filter(Boolean) as { vehicle_category: string; final_approved_price: number | null; range_low: number | null; range_high: number | null; lowest_observed: number | null; highest_observed: number | null }[];
      const seen = new Set<string>();
      for (const r of rules) {
        if (seen.has(r.vehicle_category)) continue;
        seen.add(r.vehicle_category);
        const low = r.range_low ?? r.lowest_observed;
        const high = r.range_high ?? r.highest_observed;
        const price = r.final_approved_price ?? high ?? low;
        if (price) out.push({ label: PB_LABEL[r.vehicle_category] ?? r.vehicle_category, price, note: r.final_approved_price ? "approved price" : low && high ? `seen ${low}–${high}` : "seen before" });
      }
      setSugg(out);
      setHistory(((res?.history ?? []) as { quote_reference: string; vehicle: string | null; quoted_price: number | null; trip_date: string }[])
        .slice(0, 3).map((h) => `${h.quote_reference}: ${h.vehicle ?? "?"} SAR ${h.quoted_price ?? "?"} (${h.trip_date})`));
    }).catch(() => setSugg([]));
  }, [lead.pickup, lead.dropoff, lead.trip_type]);

  function applySuggestion(s: Suggestion) {
    const k = vehicleKey(s.label) ?? "custom";
    setEdited(null);
    setOpts((cur) => {
      const i = cur.findIndex((o) => o.key === k && (k !== "custom" || o.label === s.label));
      if (i >= 0) return cur.map((o, j) => (j === i ? { ...o, price: String(s.price) } : o));
      const emptyIdx = cur.findIndex((o) => !o.price);
      const row = { key: k, label: k === "custom" ? s.label : "", price: String(s.price) };
      return emptyIdx >= 0 ? cur.map((o, j) => (j === emptyIdx ? row : o)) : [...cur, row];
    });
  }

  async function save(open: boolean) {
    if (!options.length) { setErr("Enter at least one price"); return; }
    setErr(null); setBusy(true);
    // open WhatsApp first (same click → no popup blocker), then record
    if (open && lead.customer_phone) window.open(waLinkTo(lead.customer_phone, msg), "_blank", "noopener");
    try { await post(`/api/admin/upcoming/${lead.id}`, { action: "price_sent", options, currency, lang }); onSaved(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Failed"); setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="max-h-[95vh] w-full max-w-5xl overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Send price</p>
            <h3 className="text-lg font-bold text-slate-900">{lead.customer_name || "No name"} · {lead.pickup ?? "?"} → {lead.dropoff ?? "?"}</h3>
            <p className="text-xs text-slate-500">{lead.trip_date ?? "no date"}{lead.trip_time ? ` ${lead.trip_time.slice(0, 5)}` : ""} · {lead.passengers ?? "?"} pax · asked for: {lead.vehicle ?? "not said"}</p>
          </div>
          <button className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" onClick={onClose} aria-label="Close"><X className="h-5 w-5" /></button>
        </div>

        <div className="grid gap-5 p-5 lg:grid-cols-2">
          {/* left: inputs */}
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <div>
                <p className="mb-1 text-xs font-medium text-slate-500">Message language</p>
                <div className="inline-flex rounded-xl border border-slate-200 p-0.5">
                  {(["en", "ar"] as const).map((l) => (
                    <button key={l} onClick={() => { setLang(l); setEdited(null); }} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${lang === l ? "bg-emerald-600 text-white" : "text-slate-600"}`}>{l === "en" ? "English" : "العربية"}</button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1 text-xs font-medium text-slate-500">Currency</p>
                <select className={`${field} w-28`} value={currency} onChange={(e) => { setCurrency(e.target.value); setEdited(null); }}>
                  {["SAR", "QAR", "AED", "KWD", "BHD", "OMR", "USD"].map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-medium text-slate-500">Price per car — fill only what you want to offer</p>
              <div className="space-y-2">
                {opts.map((o, i) => (
                  <div key={i} className="flex gap-2">
                    <select className={`${field} w-40 shrink-0`} value={o.key} onChange={(e) => { setEdited(null); setOpts(opts.map((x, j) => (j === i ? { ...x, key: e.target.value } : x))); }}>
                      {VEHICLE_CHOICES.map((v) => <option key={v.key} value={v.key}>{v.en}{v.key === reqKey ? " (asked)" : ""}</option>)}
                      <option value="custom">Custom label…</option>
                    </select>
                    {o.key === "custom" && <input className={field} placeholder="e.g. Return trip – SUV" value={o.label} onChange={(e) => { setEdited(null); setOpts(opts.map((x, j) => (j === i ? { ...x, label: e.target.value } : x))); }} />}
                    <input className={`${field} w-32 shrink-0 text-right font-semibold`} inputMode="decimal" placeholder="Price" value={o.price} autoFocus={i === 0}
                      onChange={(e) => { setEdited(null); setOpts(opts.map((x, j) => (j === i ? { ...x, price: e.target.value.replace(/[^0-9.]/g, "") } : x))); }} />
                    {opts.length > 1 && <button className="rounded-lg px-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" onClick={() => setOpts(opts.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 className="h-4 w-4" /></button>}
                  </div>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {VEHICLE_CHOICES.filter((v) => !opts.some((o) => o.key === v.key)).map((v) => (
                  <button key={v.key} onClick={() => setOpts([...opts, { key: v.key, label: "", price: "" }])} className="rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:border-emerald-400 hover:text-emerald-700">+ {v.en}</button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
              <p className="flex items-center gap-1.5 text-xs font-bold text-amber-900"><BookOpen className="h-3.5 w-3.5" /> Pricing Book for this route</p>
              {sugg === null ? <p className="mt-1 text-xs text-amber-800"><Loader2 className="inline h-3 w-3 animate-spin" /> checking…</p>
                : sugg.length === 0 ? <p className="mt-1 text-xs text-amber-800">No saved price for this route yet — your price will help next time.</p>
                : <div className="mt-2 flex flex-wrap gap-1.5">{sugg.map((s) => (
                    <button key={s.label} onClick={() => applySuggestion(s)} className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 ring-1 ring-amber-200 hover:ring-amber-400">
                      {s.label}: SAR {s.price.toLocaleString("en-US")} <span className="font-normal text-amber-700">· {s.note}</span>
                    </button>))}</div>}
              {history.length > 0 && <ul className="mt-2 space-y-0.5 text-[11px] text-amber-800">{history.map((h) => <li key={h}>{h}</li>)}</ul>}
            </div>

            <div>
              <p className="mb-1 text-xs font-medium text-slate-500">Extra line (optional)</p>
              <textarea className={`${field} h-20 py-2`} placeholder={lang === "ar" ? "مثال: السعر يشمل الانتظار في المطار" : "e.g. Price includes the border crossing"} value={note} onChange={(e) => { setNote(e.target.value); setEdited(null); }} />
            </div>
          </div>

          {/* right: preview */}
          <div className="flex flex-col">
            <div className="mb-1 flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">WhatsApp message — you can edit it</p>
              {edited !== null && <button className="text-xs font-semibold text-emerald-700" onClick={() => setEdited(null)}>Reset to auto text</button>}
            </div>
            <textarea dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-[340px] flex-1 rounded-xl border border-slate-200 bg-[#ECE5DD] p-4 font-sans text-sm leading-relaxed text-slate-900 outline-none focus:ring-2 focus:ring-emerald-100"
              value={msg} onChange={(e) => setEdited(e.target.value)} />
            {err && <p className="mt-2 text-sm text-rose-600">{err}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button className={wa} disabled={busy || !lead.customer_phone || !options.length} onClick={() => save(true)}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />} Open WhatsApp &amp; mark sent
              </button>
              <CopyBtn text={msg} label="Copy message" />
              <button className={soft} disabled={busy || !options.length} onClick={() => save(false)}><Check className="h-4 w-4" /> Already sent — just save</button>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">Nothing is sent automatically. WhatsApp opens with this text; you press send. Saving moves the lead to “Price sent” and adds it to Follow-ups (reminder email if the trip gets close without a reply).</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Ask-for-info / follow-up message ─────────────────────────────────────────────────────────
function QuickMessage({ lead, kind, onClose, onDone }: { lead: UpcomingLead; kind: "ask" | "nudge"; onClose: () => void; onDone: () => void }) {
  const [lang, setLang] = useState<MsgLang>(guessLang(lead.language, lead.customer_name));
  const auto = kind === "ask" ? buildAskInfoMessage(lead, lang) : buildNudgeMessage(lead, lead.price_line ? (lang === "ar" ? `السعر: ${lead.price_line}` : `Price: ${lead.price_line}`) : null, lang);
  const [edited, setEdited] = useState<string | null>(null);
  const msg = edited ?? auto;
  async function go() {
    if (lead.customer_phone) window.open(waLinkTo(lead.customer_phone, msg), "_blank", "noopener");
    if (lead.kind === "lead") await post(`/api/admin/upcoming/${lead.id}`, { action: kind === "ask" ? "info_asked" : "nudged" }).catch(() => null);
    onDone();
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-bold text-slate-900">{kind === "ask" ? "Ask for missing details" : "Follow-up message"} · {lead.customer_name || "No name"}</h3>
          <button className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" onClick={onClose} aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <div className="mb-2 inline-flex rounded-xl border border-slate-200 p-0.5">
          {(["en", "ar"] as const).map((l) => <button key={l} onClick={() => { setLang(l); setEdited(null); }} className={`rounded-lg px-3 py-1 text-sm font-semibold ${lang === l ? "bg-emerald-600 text-white" : "text-slate-600"}`}>{l === "en" ? "English" : "العربية"}</button>)}
        </div>
        <textarea dir={lang === "ar" ? "rtl" : "ltr"} className="h-56 w-full rounded-xl border border-slate-200 bg-[#ECE5DD] p-3 text-sm leading-relaxed outline-none" value={msg} onChange={(e) => setEdited(e.target.value)} />
        <div className="mt-3 flex flex-wrap gap-2">
          <button className={wa} onClick={go}><MessageCircle className="h-4 w-4" /> Open WhatsApp</button>
          <CopyBtn text={msg} />
        </div>
      </div>
    </div>
  );
}

