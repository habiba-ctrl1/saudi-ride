"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HeartHandshake, Hourglass, Loader2, Search, X } from "lucide-react";
import { toast } from "sonner";
import type { MissedLead, PastPriced } from "@/lib/ops/upcoming";
import { openWaBusiness } from "@/lib/wa-business";
import { WaBiz, WaBizIcon } from "@/components/admin/crm/WaBiz";
import { CityThumb } from "@/components/admin/crm/visuals";
import { CountUp } from "@/components/admin/crm/CountUp";
import { CrmWindow, crmPost as post, field, green as wa, soft, useCrm } from "@/components/admin/crm/CrmActions";
import { OldTabs } from "../OldTabs";
import { buildPastAskMessage, buildRegretMessage, guessLang, type MsgLang } from "@/lib/ops/upcoming-message";

const AGE = [["all", "All"], ["week", "Last 7 days"], ["two", "8 to 14 days"], ["old", "Older"]] as const;
type Age = (typeof AGE)[number][0];
const inAge = (d: number, a: Age) => a === "all" || (a === "week" ? d <= 7 : a === "two" ? d > 7 && d <= 14 : d > 14);

const Empty = ({ text }: { text: string }) => <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-600">{text}</div>;

/** Everyone whose travel date is over, kept away from the leads that still need work. */
export default function OldLeadsClient({ missed, pastPriced, startTab }: { missed: MissedLead[]; pastPriced: PastPriced[]; startTab?: string }) {
  const router = useRouter();
  const { refresh } = useCrm();
  const [tab, setTab] = useState<"sorry" | "priced">(startTab === "priced" || (!missed.length && pastPriced.length) ? "priced" : "sorry");
  const [age, setAge] = useState<Age>("all");
  const [q, setQ] = useState("");
  const reload = () => { router.refresh(); void refresh(); };
  const keep = <T extends MissedLead | PastPriced>(l: T[]) => {
    const s = q.trim().toLowerCase();
    return s ? l.filter((r) => [r.customer_name, r.customer_phone, r.customer_email, r.pickup, r.dropoff, r.reference].some((v) => (v ?? "").toLowerCase().includes(s))) : l;
  };
  const a = useMemo(() => keep(missed), [missed, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const b = useMemo(() => keep(pastPriced), [pastPriced, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = tab === "sorry" ? a : b;
  const tabs = [
    { k: "sorry" as const, n: a.length, t: "Never got a price", h: "Send a short sorry message", tone: "from-violet-600 to-fuchsia-700", icon: HeartHandshake },
    { k: "priced" as const, n: b.length, t: "Got a price, no answer", h: "Ask once, then close", tone: "from-sky-600 to-blue-700", icon: Hourglass },
  ];
  useEffect(() => { setAge("all"); }, [tab]);
  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <OldTabs active="leads" />
      <div className="grid gap-3 sm:grid-cols-2">
        {tabs.map((x) => (
          <button key={x.k} type="button" aria-pressed={tab === x.k} onClick={() => setTab(x.k)} className={`flex items-center gap-4 rounded-2xl p-4 text-left transition ${tab === x.k ? `bg-gradient-to-br ${x.tone} text-white shadow-lg` : "border border-slate-200 bg-white text-slate-900 hover:-translate-y-0.5 hover:shadow-md"}`}>
            <x.icon className="h-7 w-7 shrink-0" /><span className="flex-1"><b className="block">{x.t}</b><span className="text-sm">{x.h}</span></span><b className="text-3xl"><CountUp value={x.n} /></b>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {AGE.map(([k, t]) => { const n = now.filter((r) => inAge(r.days_ago, k)).length; return n || k === "all" ? (
          <button key={k} type="button" aria-pressed={age === k} onClick={() => setAge(k)} className={`min-h-10 rounded-xl px-3.5 text-sm font-semibold ${age === k ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-700"}`}>{t} <span className="opacity-75">{n}</span></button>
        ) : null; })}
        <div className="relative ml-auto w-full sm:w-64"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input aria-label="Search old leads" className={`${field} mt-0 pl-9`} placeholder="Name, phone, city" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>
      <p className="text-xs text-slate-600">Last 45 days. Older ones stay in <Link className="font-semibold text-emerald-700 underline" href="/admin/leads">Lead Inbox</Link> and the <Link className="font-semibold text-emerald-700 underline" href="/admin/marketing">Marketing list</Link>.</p>
      {tab === "sorry" ? <MissedList rows={a.filter((r) => inAge(r.days_ago, age))} onChanged={reload} /> : <PastPricedList rows={b.filter((r) => inAge(r.days_ago, age))} onChanged={reload} />}
    </div>
  );
}

// ── Missed leads: date passed, never priced ──────────────────────────────────────────────────
function MissedList({ rows, onChanged }: { rows: MissedLead[]; onChanged: () => void }) {
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const [max, setMax] = useState(20);
  const list = rows.filter((r) => !gone.has(r.id));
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

  if (!list.length) return <Empty text="Nobody here." />;
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-900">
        <p className="flex-1 basis-72"><b>These people asked for a ride and their date passed without a price.</b> One short sorry message can bring them back next time.</p>
        {withPhone.length > 0 && <button className={wa} onClick={() => setOpen(withPhone[0].id)}><HeartHandshake className="h-4 w-4" /> Go one by one</button>}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button className={soft} onClick={() => setPicked(chosen.length === list.length ? new Set() : new Set(list.map((r) => r.id)))}>{chosen.length === list.length ? "Select none" : `Select all ${list.length}`}</button>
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
function PastPricedList({ rows, onChanged }: { rows: PastPriced[]; onChanged: () => void }) {
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [asked, setAsked] = useState<Set<string>>(new Set());
  const list = rows.filter((r) => !gone.has(r.id));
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
  if (!list.length) return <Empty text="Nobody here." />;
  return (
    <section className="space-y-3">
      <p className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900"><b>These people got a price and never answered.</b> Ask once if they still need a ride, then close.</p>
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
