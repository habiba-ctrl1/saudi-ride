"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlarmClock, Archive, BellRing, Car, Check, CheckCircle2, ExternalLink, FileText, Flame, Hourglass, Loader2, Mail, MoreHorizontal, PhoneCall, Plus, Search, Send, Snowflake, Sparkles, Sun, Users, X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import type { UpcomingLead } from "@/lib/ops/upcoming";
import { laneOf, nextStep, type Lane } from "@/lib/ops/lead-heat";
import { WaBiz } from "@/components/admin/crm/WaBiz";
import { CityThumb } from "@/components/admin/crm/visuals";
import { CountUp } from "@/components/admin/crm/CountUp";
import { SendPrice, type SendKind } from "@/components/admin/crm/SendPrice";
import { CrmWindow, crmPost, field, primary, soft, stamp, useCrm } from "@/components/admin/crm/CrmActions";

const SOURCE: Record<string, string> = {
  website_form: "Website form", website_quote: "Website calculator", website_request: "Quote form", website_booking: "Booking form", contact_form: "Contact form", whatsapp_paste: "WhatsApp", email: "Email", manual: "Added by hand",
};
// One lead sits in exactly one lane, so nobody is shown twice.
const LANES: Record<Lane, { label: string; hint: string; empty: string; tile: string; edge: string; icon: typeof Flame }> = {
  hot: { label: "Hot: price now", hint: "Travels in 0 to 3 days, no price yet", empty: "Nobody is waiting for an urgent price.", tile: "from-rose-600 to-orange-600", edge: "border-l-rose-500", icon: Flame },
  follow: { label: "Follow up", hint: "Price given, ask if they confirm", empty: "Nobody to follow up right now.", tile: "from-emerald-600 to-teal-700", edge: "border-l-emerald-500", icon: BellRing },
  warm: { label: "Warm", hint: "Travels in 4 to 14 days, no price yet", empty: "No warm leads.", tile: "from-amber-600 to-orange-700", edge: "border-l-amber-400", icon: Sun },
  cold: { label: "Cold", hint: "Later, or no date. No price yet", empty: "No cold leads.", tile: "from-sky-600 to-blue-700", edge: "border-l-sky-400", icon: Snowflake },
  waiting: { label: "Waiting for answer", hint: "Price given a short time ago, or you set a reminder", empty: "Nobody is waiting.", tile: "from-slate-600 to-slate-800", edge: "border-l-slate-300", icon: Hourglass },
  booked: { label: "Booked rides", hint: "Confirmed rides ahead", empty: "No booked rides ahead.", tile: "from-violet-600 to-indigo-700", edge: "border-l-violet-500", icon: CheckCircle2 },
};
const MAIN: Lane[] = ["hot", "follow", "warm", "cold"];
const SIDE: Lane[] = ["waiting", "booked"];
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", o);
const dayName = (d: string | null, today: string) => !d ? "No date yet" : d === today ? "Today" : d === addDays(today, 1) ? "Tomorrow" : fmt(d, { weekday: "long", day: "numeric", month: "long" });

const SAID: Record<string, string> = {
  contacted: "marked as contacted", hot: "marked as hot", unhot: "no longer hot", lost: "moved to not interested", email_seen: "email marked as answered", remind: "we will remind you tomorrow", price_given: "price marked as given",
};

export default function UpcomingClient({ rows, oldCount, today, syncError, startTab }: { rows: UpcomingLead[]; oldCount: number; today: string; syncError: string | null; startTab?: string }) {
  const router = useRouter();
  const calm = useReducedMotion();
  const { refresh } = useCrm();
  const info = useMemo(() => new Map(rows.map((r) => [r.id, { lane: laneOf(r, today), text: nextStep(r, today).text }])), [rows, today]);
  const count = (l: Lane) => rows.filter((r) => info.get(r.id)!.lane === l).length;
  // Without a choice, open the first lane that has work in it.
  const [lane, setLane] = useState<Lane>(() => (startTab && startTab in LANES ? (startTab as Lane) : MAIN.find((l) => count(l)) ?? "hot"));
  const [date, setDate] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [send, setSend] = useState<{ lead: UpcomingLead; kind: SendKind } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i), l = rows.filter((r) => r.trip_date === d);
    const open = l.filter((r) => r.stage === "pending").length, booked = l.filter((r) => r.stage === "confirmed").length;
    return { d, n: l.length, open, given: l.length - open - booked, booked };
  });
  const find = q.trim().toLowerCase();
  // Search looks at everybody; a chosen day shows everybody of that day; otherwise one lane.
  const shown = rows.filter((r) => find ? [r.customer_name, r.customer_phone, r.customer_email, r.pickup, r.dropoff, r.reference].some((v) => (v ?? "").toLowerCase().includes(find)) : date ? r.trip_date === date : info.get(r.id)!.lane === lane);
  const groups = new Map<string, UpcomingLead[]>();
  for (const r of shown) groups.set(r.trip_date ?? "", [...(groups.get(r.trip_date ?? "") ?? []), r]);
  const reload = () => { router.refresh(); void refresh(); };
  const nextLead = send ? rows.find((r) => r.id !== send.lead.id && r.kind === "lead" && info.get(r.id)!.lane === "hot") ?? null : null;
  const L = LANES[lane];

  async function act(r: UpcomingLead, action: string) {
    setBusy(r.id);
    const url = `/api/admin/upcoming/${r.id}`;
    try {
      await crmPost(url, { action });
      const back = action === "lost" ? "reopen" : action === "price_given" ? "price_undo" : null;
      toast.success(`${r.customer_name ?? "Lead"}: ${SAID[action] ?? "saved"}`, back ? { action: { label: "Undo", onClick: () => void crmPost(url, { action: back }).then(reload).catch((e) => toast.error(e.message)) } } : undefined);
      reload();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Not saved"); } finally { setBusy(null); }
  }

  const tile = (k: Lane, small = false) => {
    const T = LANES[k], n = count(k), on = !date && !find && lane === k;
    return (
      <button key={k} type="button" aria-pressed={on} onClick={() => { setLane(k); setDate(null); setQ(""); }}
        className={small
          ? `inline-flex min-h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition ${on ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-700 hover:border-slate-400"}`
          : `rounded-2xl p-4 text-left transition hover:-translate-y-0.5 ${n ? `bg-gradient-to-br text-white shadow-md ${T.tile}` : "border border-slate-200 bg-white text-slate-600"} ${on ? "outline outline-[3px] outline-offset-2 outline-slate-900" : ""} ${k === "hot" && n ? "crm-hot" : ""}`}>
        {small ? <><T.icon className="h-4 w-4" />{T.label}<b>{n}</b></> : <>
          <span className="flex items-center justify-between"><b className="text-3xl leading-none"><CountUp value={n} /></b><T.icon className="h-6 w-6" /></span>
          <span className="mt-2 block font-bold">{T.label}</span><span className="block text-xs">{T.hint}</span></>}
      </button>
    );
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Leads</h1>
          <p className="text-sm text-slate-600">{count("hot") ? `${count("hot")} ${count("hot") === 1 ? "person needs" : "people need"} a price now.` : "No urgent prices."}{count("follow") ? ` ${count("follow")} to follow up.` : ""}</p>
        </div>
        <Link href="/admin/desk" className={primary}><Plus className="h-4 w-4" /> Paste a WhatsApp chat</Link>
      </div>
      {syncError && <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900" role="alert">New website leads could not be loaded. Reload in a minute. If this stays, send a screenshot. <span className="text-xs">({syncError.slice(-120)})</span></p>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{MAIN.map((k) => tile(k))}</div>

      <div>
        <h2 className="mb-2 text-sm font-bold text-slate-900">Rides in the next 7 days: did the price go?</h2>
        <div className="grid grid-flow-col auto-cols-[minmax(7rem,1fr)] gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Travel dates">
          {days.map((x) => (
            <button key={x.d} type="button" aria-pressed={date === x.d} disabled={!x.n} onClick={() => { setDate(date === x.d ? null : x.d); setQ(""); }}
              className={`rounded-2xl border p-3 text-left transition ${date === x.d ? "border-slate-900 bg-slate-900 text-white" : x.n ? "border-slate-200 bg-white text-slate-900 hover:-translate-y-0.5 hover:shadow-md" : "border-dashed border-slate-200 text-slate-500"}`}>
              <span className="block text-xs font-semibold">{x.d === today ? "Today" : x.d === addDays(today, 1) ? "Tomorrow" : fmt(x.d, { weekday: "long" })}</span>
              <b className="block text-lg leading-tight">{fmt(x.d, { day: "numeric", month: "short" })}</b>
              <span className="mt-1.5 flex flex-col items-start gap-1 text-[11px] font-bold">
                {!x.n && <span className="font-medium">Nobody</span>}
                {x.open > 0 && <span className="rounded-full bg-rose-600 px-2 py-0.5 text-white">{x.open} no price</span>}
                {x.given > 0 && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-900">{x.given} price given</span>}
                {x.booked > 0 && <span className="rounded-full bg-violet-100 px-2 py-0.5 text-violet-900">{x.booked} booked</span>}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {SIDE.map((k) => tile(k, true))}
        {oldCount > 0 && <Link href="/admin/old-rides/leads" className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-slate-600 hover:text-slate-900"><Archive className="h-4 w-4" /> Old leads <b>{oldCount}</b></Link>}
        <div className="relative ml-auto w-full sm:w-60"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input aria-label="Search all leads" className={`${field} mt-0 pl-9`} placeholder="Name, phone, city" value={q} onChange={(e) => { setQ(e.target.value); setDate(null); }} /></div>
      </div>

      <section aria-live="polite" className="space-y-5">
        <h2 className="flex flex-wrap items-center gap-2 text-lg font-bold text-slate-900">
          {find ? `Search: ${q.trim()}` : date ? `Everyone travelling ${date === today ? "today" : date === addDays(today, 1) ? "tomorrow" : `on ${fmt(date, { weekday: "long", day: "numeric", month: "long" })}`}` : L.label}
          <span className="text-sm font-normal text-slate-600">{shown.length}</span>
          {(date || find) && <button type="button" className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-emerald-700" onClick={() => { setDate(null); setQ(""); }}><X className="h-4 w-4" /> Back to {L.label}</button>}
        </h2>
        {!shown.length && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-600"><Sparkles className="mx-auto mb-2 h-6 w-6 text-emerald-600" />{find ? "No lead matches." : L.empty}</div>}
        {[...groups].map(([d, list]) => (
          <div key={d || "none"} className="space-y-2">
            {!date && <h3 className="text-sm font-bold text-slate-700">{dayName(d || null, today)}</h3>}
            <AnimatePresence initial={!calm}>
              {list.map((r, n) => (
                <motion.div key={r.id} layout={!calm} initial={calm ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={calm ? { opacity: 0 } : { opacity: 0, x: 80 }} transition={{ duration: 0.25, delay: calm ? 0 : Math.min(n, 6) * 0.03 }}>
                  <LeadCard r={r} lane={info.get(r.id)!.lane} next={info.get(r.id)!.text} busy={busy === r.id} onSend={(kind) => setSend({ lead: r, kind })} onAct={(a) => act(r, a)} />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        ))}
      </section>

      {send && (
        <CrmWindow wide title={send.lead.customer_name || "No name"} icon={<Send className="h-5 w-5" />} onClose={() => setSend(null)}
          sub={`${send.lead.pickup ?? "?"} → ${send.lead.dropoff ?? "?"} · ${dayName(send.lead.trip_date, today)}${send.lead.trip_time ? `, ${send.lead.trip_time.slice(0, 5)}` : ""}${send.lead.passengers ? ` · ${send.lead.passengers} passengers` : ""}`}>
          <SendPrice key={send.lead.id + send.kind} start={send.kind} onSaved={reload} next={nextLead ? { name: nextLead.customer_name || "next lead", onGo: () => setSend({ lead: nextLead, kind: "price" }) } : null}
            lead={{ ...send.lead, missing: send.lead.missing.filter((m) => m !== "name"), price_line: send.lead.stage === "pending" ? null : send.lead.price_line ?? "" }} />
        </CrmWindow>
      )}
    </div>
  );
}

function LeadCard({ r, lane, next, busy, onSend, onAct }: { r: UpcomingLead; lane: Lane; next: string; busy: boolean; onSend: (k: SendKind) => void; onAct: (a: string) => void }) {
  const { openPdf } = useCrm();
  const lead = r.kind === "lead", pending = r.stage === "pending", booked = r.stage === "confirmed";
  const mail = r.email_in ? (() => { try { return JSON.parse(r.email_in) as { subject?: string; snippet?: string }; } catch { return { subject: undefined, snippet: r.email_in }; } })() : null;
  const missing = r.missing.filter((m) => m !== "name");
  const small = "inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40";
  const pdf = () => openPdf({ id: r.booking_id!, ref: r.reference, name: r.customer_name || "No name", phone: r.customer_phone, email: r.customer_email, price: r.m_quote_price, currency: r.m_quote_currency ?? "SAR", route: `${r.pickup ?? "?"} → ${r.dropoff ?? "?"}`, sent_at: r.sent_at, sent_via: r.sent_via, confirmed: booked });
  return (
    <article className={`group rounded-2xl border border-l-4 border-slate-200 bg-white p-3 shadow-sm transition hover:shadow-md sm:p-4 ${LANES[lane].edge}`}>
      <div className="flex flex-wrap items-center gap-3">
        <CityThumb dropoff={r.dropoff} pickup={r.pickup} className="h-14 w-14" />
        <div className="min-w-0 flex-1 basis-56">
          <p className="flex flex-wrap items-center gap-x-2"><b dir="auto" className="text-base text-slate-900">{r.customer_name || "No name"}</b>{r.trip_time && <span className="text-sm font-bold text-slate-700">{r.trip_time.slice(0, 5)}</span>}</p>
          <p className="text-sm text-slate-800"><bdi>{r.pickup || "Pickup?"}</bdi> <span className="text-slate-500">→</span> <bdi>{r.dropoff || "Drop-off?"}</bdi></p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-slate-600">
            {r.passengers != null && <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{r.passengers}</span>}
            {r.vehicle && <span className="inline-flex items-center gap-1"><Car className="h-3.5 w-3.5" />{r.vehicle}</span>}
            <span>{r.customer_phone || r.customer_email || "No contact"}</span>
          </p>
          <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs font-bold">
            {pending ? <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-rose-800"><Hourglass className="h-3.5 w-3.5" />No price yet</span>
              : booked ? <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-1 text-violet-900"><CheckCircle2 className="h-3.5 w-3.5" />Booked{r.price_line ? `: ${r.price_line}` : ""}</span>
              : <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-900"><CheckCircle2 className="h-3.5 w-3.5" />Price given{r.price_line ? `: ${r.price_line}` : ""}{r.sent_at ? `, ${stamp(r.sent_at)}` : ""}</span>}
            {!booked && <span className="font-semibold text-slate-700">{next}</span>}
          </p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          {pending ? <button type="button" className={`${primary} flex-1`} onClick={() => onSend("price")}><Send className="h-4 w-4" /> Send price</button>
            : booked ? (r.booking_id ? <Link className={`${soft} flex-1`} href={`/admin/quotations/${r.booking_id}`}><ExternalLink className="h-4 w-4" /> Open booking</Link> : null)
            : r.kind === "booking" && !r.sent_at ? <button type="button" className={`${primary} flex-1`} onClick={pdf}><FileText className="h-4 w-4" /> See and send PDF</button>
            : r.customer_phone ? <button type="button" className={`${primary} flex-1`} onClick={() => onSend("follow")}><BellRing className="h-4 w-4" /> Follow up</button> : null}
          {r.customer_phone && <WaBiz phone={r.customer_phone} className={`${soft} [&>svg]:h-5 [&>svg]:w-5 [&>svg]:text-[#1da851]`} title="Open the chat in WhatsApp Business"><span className="sr-only">Open the chat in WhatsApp Business</span></WaBiz>}
        </div>
      </div>
      {mail && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-sky-50 p-3 text-sm text-sky-900">
          <Mail className="h-4 w-4 shrink-0" /><span className="min-w-0 flex-1 basis-48"><b>New email: {mail.subject || "no subject"}</b>{mail.snippet ? ` ${mail.snippet.slice(0, 140)}` : ""}</span>
          <button type="button" className="min-h-9 rounded-lg bg-white px-3 font-bold text-sky-900" disabled={busy} onClick={() => onAct("email_seen")}>I answered it</button>
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-x-1 border-t border-slate-100 pt-2">
        {busy && <Loader2 className="h-4 w-4 animate-spin text-slate-500" />}
        {lead && pending && <button type="button" className={small} disabled={busy} title="You already gave the price in the chat" onClick={() => onAct("price_given")}><Check className="h-4 w-4 text-emerald-600" /> Price already given</button>}
        {lead && pending && <button type="button" className={small} disabled={busy} onClick={() => onAct("contacted")}><PhoneCall className={`h-4 w-4 ${r.contacted_at ? "text-emerald-600" : ""}`} /> Contacted{r.contacted_at ? `, ${stamp(r.contacted_at)}` : ""}</button>}
        {lead && pending && <button type="button" className={small} disabled={busy} onClick={() => onAct(lane === "hot" ? "unhot" : "hot")}><Flame className={`h-4 w-4 ${lane === "hot" ? "fill-rose-500 text-rose-600" : ""}`} /> {lane === "hot" ? "Not hot" : "Hot"}</button>}
        {lead && !booked && lane !== "waiting" && <button type="button" className={small} disabled={busy} onClick={() => onAct("remind")}><AlarmClock className="h-4 w-4" /> Remind tomorrow</button>}
        <details className="min-w-0 open:basis-full">
          <summary className={`${small} cursor-pointer list-none`}><MoreHorizontal className="h-4 w-4" /> More</summary>
          <div className="mt-2 space-y-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
            <p>{r.reference} · {SOURCE[r.source] ?? "Lead"} · came {stamp(r.received_at)}{r.other_refs.length ? ` · also asked: ${r.other_refs.join(", ")}` : ""}{r.luggage ? ` · luggage: ${r.luggage}` : ""}{r.trip_type ? ` · ${r.trip_type.replace(/_/g, " ")}` : ""}</p>
            {missing.length > 0 && <p className="font-semibold text-amber-900">Missing: {missing.join(", ")}</p>}
            {r.customer_email && <p><a className="font-semibold text-emerald-700 underline" href={`mailto:${r.customer_email}`}>{r.customer_email}</a></p>}
            {(r.raw_text || r.notes) && <p dir="auto" className="whitespace-pre-wrap">{[r.raw_text, r.notes].filter(Boolean).join("\n\n")}</p>}
            <div className="flex flex-wrap gap-2">
              {lead && pending && missing.length > 0 && r.customer_phone && <button type="button" className={soft} onClick={() => onSend("ask")}>Ask for details</button>}
              {lead && r.stage === "sent" && <button type="button" className={soft} onClick={() => onSend("price")}><Send className="h-4 w-4" /> New price</button>}
              {lead && !booked && !r.m_quote_ref && !r.quote_reference && <Link href={`/admin/desk?lead=${r.id}`} className={soft}><FileText className="h-4 w-4" /> Make quotation PDF</Link>}
              {r.booking_id && r.m_quote_price != null && <button type="button" className={soft} onClick={pdf}><FileText className="h-4 w-4" /> PDF</button>}
              {(r.m_quote_ref || r.quote_reference) && lead && <Link className={soft} href={`/admin/quotations?q=${encodeURIComponent(r.m_quote_ref || r.quote_reference || "")}`}><ExternalLink className="h-4 w-4" /> {r.m_quote_ref || r.quote_reference}</Link>}
              <Link className={soft} href={lead ? `/admin/leads/${r.id}` : `/admin/quotations/${r.booking_id}`}><ExternalLink className="h-4 w-4" /> Full page</Link>
              {lead && !booked && <button type="button" className={`${soft} text-rose-700`} disabled={busy} onClick={() => onAct("lost")}><X className="h-4 w-4" /> Not interested</button>}
            </div>
          </div>
        </details>
      </div>
    </article>
  );
}
