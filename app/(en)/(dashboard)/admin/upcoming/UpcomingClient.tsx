"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarClock, MessageCircle, FileText, Flame, HeartHandshake, Snowflake, Sun, AlarmClock, PhoneCall, Copy, Check, Send, X, Plus, Trash2, Search, Users, Luggage, Car, Clock, Phone, Mail,
  Globe, HelpCircle, BellRing, CheckCircle2, Hourglass, Sparkles, BookOpen, ExternalLink, Loader2,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import type { MissedLead, PastPriced, UpcomingLead, Stage } from "@/lib/ops/upcoming";
import { heatOf, nextStep, type Heat, type Step } from "@/lib/ops/lead-heat";
import { openWaBusiness } from "@/lib/wa-business";
import { WaBiz, WaBizIcon } from "@/components/admin/crm/WaBiz";
import { CityThumb } from "@/components/admin/crm/visuals";
import { CrmWindow, crmPost, useCrm } from "@/components/admin/crm/CrmActions";
import {
  VEHICLE_CHOICES, buildAskInfoMessage, buildNudgeMessage, buildPastAskMessage, buildQuoteMessage, buildRegretMessage, guessLang, vehicleKey, type MsgLang, type PriceOption,
} from "@/lib/ops/upcoming-message";

// ── styles (same light/emerald system as Ride Desk) ─────────────────────────────────────────
const btn = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition disabled:opacity-40";
const primary = `${btn} bg-emerald-600 text-white shadow-sm`;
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

const post = (url: string, body: unknown) => crmPost(url, body);

function CopyBtn({ text, label = "Copy", className = soft }: { text: string; label?: string; className?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className={className} onClick={async () => { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); }}>
      {ok ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {ok ? "Copied" : label}
    </button>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────────────────────
type Tab = Heat | "missed" | "all";
const TAB_KEYS: Tab[] = ["hot", "warm", "cold", "missed", "all"];
const HEAT: Record<Heat, { label: string; hint: string; tile: string; chip: string; border: string; icon: typeof Flame }> = {
  hot: { label: "Hot", hint: "Travel within 3 days", tile: "from-rose-500 to-orange-500", chip: "bg-rose-600 text-white", border: "border-l-rose-500", icon: Flame },
  warm: { label: "Warm", hint: "Travel in 4 to 14 days", tile: "from-amber-600 to-orange-700", chip: "bg-amber-100 text-amber-900", border: "border-l-amber-400", icon: Sun },
  cold: { label: "Cold", hint: "Later, or no date yet", tile: "from-sky-600 to-blue-700", chip: "bg-sky-100 text-sky-900", border: "border-l-sky-400", icon: Snowflake },
};
const STEP: Record<Step, string> = { price: "Need a price", follow: "Follow up", waiting: "Waiting", confirmed: "Booked rides" };
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

export default function UpcomingClient({ rows, missed, pastPriced, today, syncError, startTab, startLead }: { rows: UpcomingLead[]; missed: MissedLead[]; pastPriced: PastPriced[]; today: string; syncError: string | null; startTab?: string; startLead?: string }) {
  const router = useRouter();
  const calm = useReducedMotion();
  const { refresh, celebrate } = useCrm();
  const wanted = startLead ? rows.find((r) => r.id === startLead) ?? null : null;
  const [tab, setTab] = useState<Tab>(() => TAB_KEYS.find((k) => k === startTab) ?? (wanted ? heatOf(wanted) : "all"));
  const [step, setStep] = useState<Step | "all">("all");
  const [date, setDate] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [compose, setCompose] = useState<UpcomingLead | null>(wanted?.kind === "lead" && wanted.stage !== "confirmed" ? wanted : null);
  const [quick, setQuick] = useState<{ lead: UpcomingLead; kind: "ask" | "nudge" } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const info = useMemo(() => new Map(rows.map((r) => [r.id, { heat: heatOf(r), ...nextStep(r, today) }])), [rows, today]);
  const heatCount = (h: Heat) => {
    const l = rows.filter((r) => info.get(r.id)!.heat === h && r.stage !== "confirmed");
    return { n: l.length, price: l.filter((r) => info.get(r.id)!.step === "price").length, follow: l.filter((r) => info.get(r.id)!.step === "follow").length };
  };
  // The next 7 days in order: how many people travel, and how many of them still have no price.
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i);
    const l = rows.filter((r) => r.trip_date === d);
    return { d, n: l.length, price: l.filter((r) => info.get(r.id)!.step === "price").length, follow: l.filter((r) => info.get(r.id)!.step === "follow").length, booked: l.filter((r) => r.stage === "confirmed").length };
  });

  const inTab = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter((r) => (tab === "all" || (r.stage !== "confirmed" && info.get(r.id)!.heat === tab)) && (!date || r.trip_date === date)
      && (!s || [r.customer_name, r.customer_phone, r.customer_email, r.pickup, r.dropoff, r.reference].some((v) => (v ?? "").toLowerCase().includes(s))));
  }, [rows, info, tab, date, q]);
  const steps = (["price", "follow", "waiting", "confirmed"] as Step[]).map((k) => ({ k, n: inTab.filter((r) => info.get(r.id)!.step === k).length })).filter((x) => x.n);
  const useStep = steps.some((x) => x.k === step) ? step : "all";
  const shown = useMemo(() => inTab.filter((r) => useStep === "all" || info.get(r.id)!.step === useStep), [inTab, info, useStep]);

  const groups = useMemo(() => {
    const m = new Map<string, UpcomingLead[]>();
    for (const r of shown) {
      const k = r.trip_date ?? "zzzz";
      m.set(k, [...(m.get(k) ?? []), r]);
    }
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [shown]);

  const reload = () => { router.refresh(); void refresh(); };

  const SAID: Record<string, string> = { contacted: "marked as contacted", hot: "marked as hot", unhot: "no longer hot", lost: "moved to not interested", email_seen: "email marked as answered", remind: "we will remind you tomorrow", price_given: "price marked as given" };
  async function act(lead: UpcomingLead, action: string) {
    setBusy(lead.id + action); setErr(null);
    try {
      await post(`/api/admin/upcoming/${lead.id}`, { action });
      toast.success(`${lead.customer_name ?? "Lead"}: ${SAID[action] ?? "saved"}`, action === "lost"
        ? { action: { label: "Undo", onClick: () => void post(`/api/admin/upcoming/${lead.id}`, { action: "reopen" }).then(reload).catch((e) => setErr(e.message)) } } : undefined);
      reload();
    } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(null); }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      {/* Header */}
      <div className="crm-hero overflow-hidden rounded-3xl p-5 text-white shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl"><CalendarClock className="h-7 w-7 text-yellow-300" /> Leads</h1>
            <p className="mt-1 max-w-2xl text-sm text-emerald-50">Everyone who asked for a ride: website forms, email and pasted WhatsApp chats. Give the hot ones a price first. If the date passes, the lead moves to Date passed.</p>
          </div>
          <Link href="/admin/desk" className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 text-sm font-semibold backdrop-blur hover:bg-white/20"><Plus className="h-4 w-4" /> Paste a new WhatsApp chat</Link>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(["hot", "warm", "cold"] as const).map((h) => {
            const H = HEAT[h], c = heatCount(h);
            return (
              <button type="button" key={h} aria-pressed={tab === h} onClick={() => { setTab(tab === h ? "all" : h); setDate(null); }}
                className={`rounded-2xl bg-gradient-to-br px-4 py-3 text-left text-white shadow-md transition hover:-translate-y-0.5 ${H.tile} ${tab === h ? "ring-4 ring-white/80" : ""} ${h === "hot" && c.price ? "crm-hot" : ""}`}>
                <span className="flex items-center justify-between"><b className="text-3xl leading-none">{c.n}</b><H.icon className="h-6 w-6" /></span>
                <span className="mt-1.5 block text-sm font-bold">{H.label}</span>
                <span className="block text-xs">{H.hint}</span>
                <span className="mt-1 block text-xs font-semibold">{c.price ? `${c.price} need a price` : c.follow ? `${c.follow} to follow up` : "All answered"}</span>
              </button>
            );
          })}
          <button type="button" aria-pressed={tab === "missed"} onClick={() => setTab(tab === "missed" ? "all" : "missed")} className={`rounded-2xl bg-gradient-to-br from-slate-600 to-violet-800 px-4 py-3 text-left text-white shadow-md transition hover:-translate-y-0.5 ${tab === "missed" ? "ring-4 ring-white/80" : ""}`}>
            <span className="flex items-center justify-between"><b className="text-3xl leading-none">{missed.length + pastPriced.length}</b><HeartHandshake className="h-6 w-6" /></span>
            <span className="mt-1.5 block text-sm font-bold">Date passed</span>
            <span className="block text-xs">{missed.length} never got a price</span>
            <span className="mt-1 block text-xs font-semibold">{pastPriced.length} never answered</span>
          </button>
        </div>
      </div>

      {syncError && <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">Website sync had a problem ({syncError}). Older data is still shown — reload in a minute.</p>}
      {err && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">{err}</p>}

      {/* Next 7 days, in order */}
      {tab !== "missed" && (
        <div className="grid grid-flow-col auto-cols-[minmax(7.25rem,1fr)] gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Travel dates">
          {days.map((x, i) => (
            <button key={x.d} type="button" aria-pressed={date === x.d} disabled={!x.n} onClick={() => { setDate(date === x.d ? null : x.d); setTab("all"); }}
              className={`rounded-2xl border p-3 text-left transition ${date === x.d ? "border-slate-900 bg-slate-900 text-white" : x.n ? "border-slate-200 bg-white text-slate-900 hover:-translate-y-0.5 hover:shadow-md" : "border-dashed border-slate-200 bg-transparent text-slate-400"}`}>
              <span className="block text-xs font-semibold">{i === 0 ? "Today" : i === 1 ? "Tomorrow" : new Date(`${x.d}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long" })}</span>
              <b className="block text-lg leading-tight">{new Date(`${x.d}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</b>
              <span className="mt-1.5 flex flex-wrap gap-1 text-[11px] font-bold">
                {!x.n && <span className="font-medium">Nobody</span>}
                {x.price > 0 && <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-white">{x.price} need price</span>}
                {x.follow > 0 && <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-amber-900">{x.follow} follow up</span>}
                {x.booked > 0 && <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-emerald-900">{x.booked} booked</span>}
                {x.n > 0 && x.price + x.follow + x.booked === 0 && <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-slate-700">{x.n} waiting</span>}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* What to do + search */}
      <div className="flex flex-wrap items-center gap-2">
        {tab !== "missed" && [{ k: "all" as const, n: inTab.length }, ...steps].map((x) => (
          <button key={x.k} type="button" aria-pressed={useStep === x.k} onClick={() => setStep(x.k)}
            className={`min-h-10 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${useStep === x.k ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-600 hover:text-slate-900"}`}>
            {x.k === "all" ? "Everyone" : STEP[x.k]} <span className="ml-1 opacity-70">{x.n}</span>
          </button>
        ))}
        {(tab !== "all" || date) && <button type="button" onClick={() => { setTab("all"); setDate(null); setStep("all"); }} className="inline-flex min-h-10 items-center gap-1 px-2 text-sm font-semibold text-emerald-700"><X className="h-4 w-4" /> {tab === "missed" ? "Back to upcoming" : `Clear ${date ? "date" : HEAT[tab as Heat].label}`}</button>}
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input aria-label="Search leads" className={`${field} pl-9`} placeholder="Name, phone, city" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {tab === "missed" && <div className="space-y-8"><MissedList rows={missed} q={q} onChanged={reload} />{pastPriced.length > 0 && <PastPricedList rows={pastPriced} q={q} onChanged={reload} />}</div>}

      {tab !== "missed" && !groups.length && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          <Sparkles className="mx-auto mb-2 h-6 w-6 text-emerald-500" />
          {tab === "hot" ? "No hot leads. Nobody travels in the next 3 days without an answer." : "Nothing here."}
        </div>
      )}

      {tab !== "missed" && groups.map(([d, list]) => {
        const lbl = dayLabel(d === "zzzz" ? null : d, today);
        return (
          <section key={d} className="space-y-3">
            <div className="sticky top-0 z-10 -mx-1 flex items-baseline gap-2 bg-slate-50/95 px-1 py-1.5 backdrop-blur">
              <h2 className="text-sm font-bold text-slate-900">{lbl.title}</h2>
              {lbl.sub && <span className="text-xs text-slate-500">{lbl.sub}</span>}
              <span className="text-xs text-slate-400">· {list.length}</span>
            </div>
            <AnimatePresence initial={!calm}>
              {list.map((r, n) => (
                <motion.div key={r.id} layout={!calm} initial={calm ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={calm ? { opacity: 0 } : { opacity: 0, x: 80 }} transition={{ duration: 0.3, delay: calm ? 0 : Math.min(n, 6) * 0.04 }}>
                  <LeadCard r={r} heat={info.get(r.id)!.heat} next={info.get(r.id)!} busy={busy} onCompose={() => setCompose(r)} onQuick={(kind) => setQuick({ lead: r, kind })} onAct={(a) => act(r, a)} />
                </motion.div>
              ))}
            </AnimatePresence>
          </section>
        );
      })}

      {compose && <Composer lead={compose} onClose={() => setCompose(null)} onSaved={() => {
        const l = compose;
        setCompose(null); celebrate(); reload();
        toast.success(`${l.customer_name ?? "Lead"}: price saved as sent`, { duration: 9000, description: "The CRM reminds you if there is no answer.", action: { label: "Make PDF", onClick: () => router.push(`/admin/desk?lead=${l.id}`) } });
      }} />}
      {quick && <QuickMessage lead={quick.lead} kind={quick.kind} onClose={() => setQuick(null)} onDone={() => { setQuick(null); toast.success("Saved in the CRM"); reload(); }} />}
    </div>
  );
}

// ── One lead card ─────────────────────────────────────────────────────────────────────────────
function LeadCard({ r, heat, next, busy, onCompose, onQuick, onAct }: { r: UpcomingLead; heat: Heat; next: { step: Step; text: string }; busy: string | null; onCompose: () => void; onQuick: (k: "ask" | "nudge") => void; onAct: (a: string) => void }) {
  const src = SOURCE[r.source] ?? SOURCE.manual;
  const st = STAGE[r.stage];
  const hot = heat === "hot";
  const H = HEAT[heat];
  const { openPdf } = useCrm();
  const mail = r.email_in ? (() => { try { return JSON.parse(r.email_in) as { subject?: string; snippet?: string }; } catch { return { snippet: r.email_in }; } })() : null;
  const urgent = r.stage === "pending" && r.days_left != null && r.days_left <= 1;
  const missing = r.missing.filter((m) => !["name"].includes(m));
  const SrcIcon = src.icon;
  const StIcon = st.icon;
  const pdfLink = r.kind === "lead" && r.stage !== "confirmed" && !r.m_quote_ref && !r.quote_reference && <Link href={`/admin/desk?lead=${r.id}`} className={soft}><FileText className="h-4 w-4" /> Make quotation PDF</Link>;
  const openLinks = (
    <>
          {r.kind === "booking" && r.booking_id ? (
            <Link href={`/admin/quotations/${r.booking_id}`} className={soft}><ExternalLink className="h-4 w-4" /> Open {r.reference}</Link>
          ) : (
            <>
              {(r.m_quote_ref || r.quote_reference) && (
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
    </>
  );
  return (
    <article className={`group rounded-2xl border border-l-4 bg-white p-4 shadow-sm transition hover:shadow-md sm:p-5 border-slate-200 ${r.stage === "confirmed" ? "border-l-emerald-500" : H.border} ${urgent ? "ring-1 ring-rose-200" : ""}`}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        {/* time column */}
        <div className="flex shrink-0 items-center gap-3 lg:w-24 lg:flex-col lg:items-start lg:gap-2">
          <CityThumb dropoff={r.dropoff} pickup={r.pickup} className="h-16 w-16 lg:h-20 lg:w-24" />
          <div className="text-xl font-bold tabular-nums text-slate-900">{r.trip_time ? r.trip_time.slice(0, 5) : "--:--"}</div>
          {r.stage !== "confirmed" && <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${H.chip} ${urgent ? "crm-hot" : ""}`}><H.icon className="h-3 w-3" /> {H.label}{r.days_left != null ? ` · ${r.days_left === 0 ? "today" : r.days_left === 1 ? "tomorrow" : `${r.days_left} days`}` : ""}</span>}
        </div>

        {/* details */}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-slate-900">{r.customer_name || "No name"}</h3>
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${src.tone}`}><SrcIcon className="h-3 w-3" /> {src.label}</span>
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${st.tone}`}><StIcon className="h-3 w-3" /> {st.label}</span>
            {r.contacted_at && r.stage === "pending" && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"><PhoneCall className="h-3 w-3" /> Contacted</span>}
            <span className="text-[11px] text-slate-500">{r.reference} · received {ago(r.received_at)}</span>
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

          {mail && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
              <Mail className="h-4 w-4 shrink-0" /><span className="min-w-0 flex-1 basis-48"><b>New email: {mail.subject || "no subject"}</b>{mail.snippet ? ` · ${mail.snippet.slice(0, 160)}` : ""}</span>
              <button className="min-h-9 rounded-lg bg-white px-3 font-bold text-sky-800 ring-1 ring-sky-200" onClick={() => onAct("email_seen")}>I answered it</button>
            </div>
          )}
          {r.kind === "booking" && !r.sent_at && <p className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900">Quotation {r.reference} is made, but the PDF is not marked as sent.</p>}
          {r.price_line && (r.kind === "lead" || r.sent_at) && <p className="rounded-lg bg-sky-50 px-3 py-1.5 text-xs text-sky-900"><b>Price sent:</b> {r.price_line}{r.sent_at ? ` · ${ago(r.sent_at)}` : ""}{r.nudged_at ? ` · followed up ${ago(r.nudged_at)}` : ""}</p>}
          {(r.notes || r.raw_text) && (
            <details className="text-xs text-slate-500">
              <summary className="cursor-pointer select-none font-semibold text-slate-600">Customer message / notes</summary>
              <p className="mt-1 whitespace-pre-wrap rounded-lg bg-slate-50 p-2">{[r.raw_text, r.notes].filter(Boolean).join("\n\n")}</p>
            </details>
          )}
        </div>

        {/* actions */}
        <div className="flex shrink-0 flex-wrap gap-2 lg:w-56 lg:flex-col">
          <p className={`order-first w-full rounded-lg px-3 py-2 text-sm font-bold ${next.step === "price" ? "bg-rose-50 text-rose-800" : next.step === "follow" ? "bg-amber-50 text-amber-900" : next.step === "confirmed" ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>{next.text}</p>
          {r.customer_phone && (
            <WaBiz phone={r.customer_phone} className={`${soft} [&>svg]:text-[#1da851]`} title="Open this chat in WhatsApp Business">Open chat</WaBiz>
          )}
          {r.stage === "pending" && (
            <>
              <button className={`${primary} order-first`} onClick={onCompose}><Send className="h-4 w-4" /> Send price</button>
              {r.kind === "lead" && <button className={soft} disabled={busy === r.id + "price_given"} title="You already gave the price in the chat" onClick={() => onAct("price_given")}><Check className="h-4 w-4" /> Price already given</button>}
              <div className="flex gap-2">
                <button className={`${soft} flex-1`} disabled={busy === r.id + "contacted"} onClick={() => onAct("contacted")}><PhoneCall className="h-4 w-4" /> Contacted</button>
                <button className={`${soft} ${hot ? "text-rose-600" : ""}`} aria-pressed={hot} title={hot ? "Not hot" : "Mark as hot"} aria-label={hot ? "Not hot" : "Mark as hot"} onClick={() => onAct(hot ? "unhot" : "hot")}><Flame className={`h-4 w-4 ${hot ? "fill-rose-500" : ""}`} /></button>
              </div>
              {(missing.length > 0 || !r.trip_date) && r.customer_phone && <button className={soft} onClick={() => onQuick("ask")}><HelpCircle className="h-4 w-4" /> Ask missing info</button>}
            </>
          )}
          {r.stage === "sent" && (
            <>
              {r.customer_phone && <button className={primary} onClick={() => onQuick("nudge")}><BellRing className="h-4 w-4" /> Follow-up message</button>}
              {r.kind === "lead" && <button className={soft} onClick={onCompose}><Send className="h-4 w-4" /> New / revised price</button>}
            </>
          )}
          {r.kind === "booking" && r.booking_id && r.m_quote_price != null && (
            <button className={r.sent_at ? soft : `${primary} order-first`} onClick={() => openPdf({ id: r.booking_id!, ref: r.reference, name: r.customer_name || "No name", phone: r.customer_phone, email: r.customer_email, price: r.m_quote_price, currency: r.m_quote_currency ?? "SAR", route: `${r.pickup ?? "?"} → ${r.dropoff ?? "?"}`, sent_at: r.sent_at, sent_via: r.sent_via, confirmed: r.stage === "confirmed" })}><FileText className="h-4 w-4" /> {r.sent_at ? "View PDF" : "Send PDF"}</button>
          )}
          {r.stage === "sent" && pdfLink}
          {r.kind === "booking" ? openLinks : (
            <details className="w-full rounded-xl border border-slate-200 open:bg-slate-50">
              <summary className="flex min-h-10 cursor-pointer list-none items-center justify-center text-sm font-semibold text-slate-600">More</summary>
              <div className="flex flex-wrap gap-2 p-2 lg:flex-col">
                {r.stage !== "sent" && pdfLink}
      {r.stage !== "confirmed" && next.step !== "waiting" && <button className={soft} disabled={busy === r.id + "remind"} onClick={() => onAct("remind")}><AlarmClock className="h-4 w-4" /> Remind tomorrow</button>}
                {openLinks}
              </div>
            </details>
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
    if (open && lead.customer_phone) openWaBusiness(lead.customer_phone, msg);
    try { await post(`/api/admin/upcoming/${lead.id}`, { action: "price_sent", options, currency, lang }); onSaved(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Failed"); setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="max-h-[95vh] w-full max-w-5xl overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Send price: {lead.customer_name || "No name"} · {lead.pickup ?? "?"} → {lead.dropoff ?? "?"}</h3>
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
              <p className="mb-1.5 text-xs font-medium text-slate-500">Price per car. Fill only what you want to offer</p>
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
                : sugg.length === 0 ? <p className="mt-1 text-xs text-amber-800">No saved price for this route yet.</p>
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
              <p className="text-xs font-medium text-slate-500">Message (you can edit it)</p>
              {edited !== null && <button className="text-xs font-semibold text-emerald-700" onClick={() => setEdited(null)}>Reset to auto text</button>}
            </div>
            <textarea dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-[340px] flex-1 rounded-xl border border-slate-200 bg-[#ECE5DD] p-4 font-sans text-sm leading-relaxed text-slate-900 outline-none focus:ring-2 focus:ring-emerald-100"
              value={msg} onChange={(e) => setEdited(e.target.value)} />
            {err && <p className="mt-2 text-sm text-rose-600">{err}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button className={wa} disabled={busy || !lead.customer_phone || !options.length} onClick={() => save(true)}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <WaBizIcon />} Send on WhatsApp Business
              </button>
              <CopyBtn text={msg} label="Copy message" />
              <button className={soft} disabled={busy || !options.length} onClick={() => save(false)}><Check className="h-4 w-4" /> Already sent, just save</button>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">WhatsApp Business opens with this text and you press send. The lead then moves to “Price sent”, and the CRM reminds you if there is no answer.</p>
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
    if (lead.customer_phone) openWaBusiness(lead.customer_phone, msg);
    try {
      if (lead.kind === "lead") await post(`/api/admin/upcoming/${lead.id}`, { action: kind === "ask" ? "info_asked" : "nudged" });
      else if (kind === "nudge" && lead.booking_id) await post(`/api/admin/quotations/${lead.booking_id}/whatsapp-sent`, { template: "followup" });
      onDone();
    } catch (e) { toast.error(`Not saved in the CRM: ${e instanceof Error ? e.message : "error"}`); }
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
          <button className={wa} onClick={go}><WaBizIcon /> Open WhatsApp Business</button>
          <CopyBtn text={msg} />
        </div>
      </div>
    </div>
  );
}


// ── Missed leads: date passed, never priced ──────────────────────────────────────────────────
function MissedList({ rows, q, onChanged }: { rows: MissedLead[]; q: string; onChanged: () => void }) {
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const [max, setMax] = useState(20);
  const s = q.trim().toLowerCase();
  const list = rows.filter((r) => !gone.has(r.id) && (!s || [r.customer_name, r.customer_phone, r.customer_email, r.pickup, r.dropoff, r.reference].some((v) => (v ?? "").toLowerCase().includes(s))));
  const withPhone = list.filter((r) => r.customer_phone);
  const at = withPhone.findIndex((r) => r.id === open);
  const lead = at >= 0 ? withPhone[at] : null;
  const next = lead ? withPhone[at + 1] ?? null : null;

  const [picked, setPicked] = useState<Set<string>>(new Set());
  const chosen = list.filter((r) => picked.has(r.id));
  const [closing, setClosing] = useState(false);
  async function closeMany() {
    setClosing(true);
    let n = 0;
    try { for (const r of chosen) { await post(`/api/admin/upcoming/${r.id}`, { action: "missed_closed" }); n++; setGone((g) => new Set(g).add(r.id)); } toast.success(`${n} old leads closed. You can still find them in Lead Inbox.`); }
    catch (e) { toast.error(`${n} closed, then it stopped: ${e instanceof Error ? e.message : "error"}`); }
    finally { setClosing(false); setPicked(new Set()); onChanged(); }
  }

  async function mark(r: MissedLead, action: "regret_sent" | "missed_closed" | "price_given") {
    setGone((g) => new Set(g).add(r.id));
    const back = () => setGone((g) => { const n = new Set(g); n.delete(r.id); return n; });
    try {
      await post(`/api/admin/upcoming/${r.id}`, { action });
      toast.success(action === "regret_sent" ? `${r.customer_name ?? "Lead"}: sorry message saved` : action === "price_given" ? `${r.customer_name ?? "Lead"}: price marked as given` : `${r.customer_name ?? "Lead"}: closed`,
        { action: { label: "Undo", onClick: () => void post(`/api/admin/upcoming/${r.id}`, { action: "reopen" }).then(() => { back(); onChanged(); }).catch((e) => toast.error(e.message)) } });
      onChanged();
    } catch (e) { back(); toast.error(e instanceof Error ? e.message : "Not saved"); }
  }

  if (!list.length) return <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500"><HeartHandshake className="mx-auto mb-2 h-6 w-6 text-violet-500" />No missed leads.</div>;
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-900">
        <p className="flex-1 basis-72"><b>These people asked for a ride and their date passed without a price.</b> One short sorry message can bring them back next time. Only the last 45 days are shown, one line per person.</p>
        {withPhone.length > 0 && <button className={wa} onClick={() => setOpen(withPhone[0].id)}><HeartHandshake className="h-4 w-4" /> Go one by one</button>}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button className={soft} onClick={() => setPicked(chosen.length === list.length ? new Set() : new Set(list.map((r) => r.id)))}>{chosen.length === list.length ? "Select none" : `Select all ${list.length}`}</button>
        <button className={soft} onClick={() => setPicked(new Set(list.filter((r) => r.days_ago > 14).map((r) => r.id)))}>Select older than 2 weeks</button>
        {chosen.length > 0 && <button className={`${soft} border-rose-200 text-rose-700`} disabled={closing} onClick={() => { if (confirm(`Close ${chosen.length} old leads without a message?`)) void closeMany(); }}>{closing ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />} Close {chosen.length} without a message</button>}
        <p className="basis-full text-xs text-slate-500">The CRM cannot see WhatsApp. If you gave someone a price in the chat, press &quot;Price was given&quot; and they get no sorry message.</p>
      </div>
      <ul className="space-y-2">
        {list.slice(0, max).map((r) => (
          <li key={r.id} className="crm-rise group flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <input type="checkbox" className="h-5 w-5 accent-emerald-600" aria-label={`Select ${r.customer_name ?? r.reference}`} checked={picked.has(r.id)} onChange={(e) => setPicked((p) => { const n = new Set(p); if (e.target.checked) n.add(r.id); else n.delete(r.id); return n; })} />
            <CityThumb dropoff={r.dropoff} pickup={r.pickup} className="h-12 w-12 grayscale-[.5]" />
            <div className="min-w-0 flex-1 basis-52">
              <p className="font-bold text-slate-900">{r.customer_name || "No name"} <span className="font-normal text-slate-500">· {r.days_ago === 1 ? "yesterday" : `${r.days_ago} days ago`}</span></p>
              <p className="truncate text-sm text-slate-600">{r.pickup || "?"} → {r.dropoff || "?"}</p>
              <p className="text-xs text-slate-500">{r.customer_phone || r.customer_email || "No contact"} · {r.reference}{r.contacted_at ? " · you contacted them" : ""}</p>
            </div>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              {r.customer_phone && <button className={`${wa} flex-1 sm:flex-none`} onClick={() => setOpen(r.id)}><WaBizIcon /> Sorry message</button>}
              <button className={soft} onClick={() => mark(r, "price_given")}>Price was given</button>
              <button className={soft} onClick={() => mark(r, "missed_closed")}><X className="h-4 w-4" /> Close</button>
            </div>
          </li>
        ))}
      </ul>
      {list.length > max && <button className={`${soft} w-full`} onClick={() => setMax(max + 30)}>Show more ({list.length - max})</button>}
      {lead && <RegretWindow key={lead.id} lead={lead} left={withPhone.length} onClose={() => setOpen(null)} onSkip={next ? () => setOpen(next.id) : null}
        onSent={() => { void mark(lead, "regret_sent"); setOpen(next?.id ?? null); }} />}
    </section>
  );
}

function RegretWindow({ lead, left, onClose, onSkip, onSent }: { lead: MissedLead; left: number; onClose: () => void; onSkip: (() => void) | null; onSent: () => void }) {
  const [lang, setLang] = useState<MsgLang>(guessLang(lead.language, lead.customer_name));
  const [edited, setEdited] = useState<string | null>(null);
  const msg = edited ?? buildRegretMessage(lead, lang);
  return (
    <CrmWindow title="Sorry message" icon={<HeartHandshake className="h-5 w-5" />} sub={`${lead.customer_name || "No name"} · ${lead.pickup ?? "?"} → ${lead.dropoff ?? "?"} · ${left} left`} onClose={onClose}>
      <div className="mb-2 inline-flex rounded-xl border border-slate-200 p-0.5">
        {(["en", "ar"] as const).map((l) => <button key={l} aria-pressed={lang === l} onClick={() => { setLang(l); setEdited(null); }} className={`min-h-9 rounded-lg px-3 text-sm font-semibold ${lang === l ? "bg-emerald-600 text-white" : "text-slate-600"}`}>{l === "en" ? "English" : "العربية"}</button>)}
      </div>
      <textarea aria-label="Message" dir={lang === "ar" ? "rtl" : "ltr"} className="h-64 w-full rounded-xl border border-slate-200 bg-[#ECE5DD] p-3 text-sm leading-relaxed text-slate-900 outline-none" value={msg} onChange={(e) => setEdited(e.target.value)} />
      <div className="mt-3 flex flex-wrap gap-2">
        <button className={`${wa} flex-1`} onClick={() => { openWaBusiness(lead.customer_phone!, msg); onSent(); }}><WaBizIcon /> Open in WhatsApp Business</button>
        {onSkip && <button className={soft} onClick={onSkip}>Skip</button>}
      </div>
      <p className="mt-2 text-xs text-slate-500">You press send in WhatsApp. Send only a few at a time, because WhatsApp can block a number that messages many people at once.</p>
    </CrmWindow>
  );
}

// ── Price sent, date passed, no answer: ask once, then close ─────────────────────────────────
function PastPricedList({ rows, q, onChanged }: { rows: PastPriced[]; q: string; onChanged: () => void }) {
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [asked, setAsked] = useState<Set<string>>(new Set());
  const s = q.trim().toLowerCase();
  const list = rows.filter((r) => !gone.has(r.id) && (!s || [r.customer_name, r.customer_phone, r.pickup, r.dropoff, r.reference].some((v) => (v ?? "").toLowerCase().includes(s))));
  async function ask(r: PastPriced) {
    try {
      if (r.kind === "lead") await post(`/api/admin/upcoming/${r.id}`, { action: "nudged" });
      else await post(`/api/admin/quotations/${r.id}/whatsapp-sent`, { template: "followup" });
      setAsked((x) => new Set(x).add(r.id)); toast.success(`${r.customer_name ?? "Customer"}: message saved`); onChanged();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Not saved"); }
  }
  async function close(r: PastPriced) {
    try {
      await (r.kind === "lead" ? post(`/api/admin/upcoming/${r.id}`, { action: "lost" }) : post(`/api/admin/desk/${r.id}`, { action: "lost" }));
      setGone((x) => new Set(x).add(r.id)); toast.success(`${r.customer_name ?? "Customer"}: closed`); onChanged();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Not saved"); }
  }
  if (!list.length) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-base font-bold text-slate-900">Price was sent, no answer <span className="font-normal text-slate-500">({list.length})</span></h2>
      <p className="text-sm text-slate-600">Their date is over. Ask once if they still need a ride, then close.</p>
      <ul className="space-y-2">
        {list.map((r) => {
          const done = asked.has(r.id) || !!r.asked_at;
          return (
            <li key={r.id} className="group flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <CityThumb dropoff={r.dropoff} pickup={r.pickup} className="h-12 w-12" />
              <div className="min-w-0 flex-1 basis-52">
                <p className="font-bold text-slate-900">{r.customer_name || "No name"} <span className="font-normal text-slate-500">· {r.days_ago === 1 ? "yesterday" : `${r.days_ago} days ago`}</span></p>
                <p className="truncate text-sm text-slate-600">{r.pickup || "?"} → {r.dropoff || "?"}</p>
                <p className="text-xs text-slate-500">{r.reference}{r.price != null ? ` · ${r.currency ?? "SAR"} ${r.price.toLocaleString("en-US")}` : ""}{done ? " · asked already" : ""}</p>
              </div>
              <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                {r.customer_phone && <WaBiz phone={r.customer_phone} className={done ? soft : wa} text={buildPastAskMessage(r, guessLang(r.language, r.customer_name))} onOpen={() => void ask(r)}>{done ? "Ask again" : "Ask once"}</WaBiz>}
                <button className={soft} onClick={() => close(r)}><X className="h-4 w-4" /> Close</button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
