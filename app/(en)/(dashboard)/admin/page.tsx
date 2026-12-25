import { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle, ArrowRight, CalendarCheck, CalendarClock, ChevronDown, CalendarDays, CheckCircle2, CircleDollarSign,
  ClipboardPaste, Inbox, Plus, Sparkles, TrendingUp, UserX, Wallet,
} from "lucide-react";
import { HeroNumbers } from "@/components/admin/crm/HeroNumbers";
import { TodayQueue } from "@/components/admin/crm/TodayQueue";
import { CityThumb, TravelScene } from "@/components/admin/crm/visuals";
import { WaBizIcon } from "@/components/admin/crm/WaBiz";
import { CountUp } from "@/components/admin/crm/CountUp";
import { LiveBar } from "@/components/admin/crm/LiveBar";
import { MoneyTrend, QuoteTrend } from "@/components/admin/crm/TrendChart";
import { getTrend } from "@/lib/ops/trend";
import { getDashboard, type ForeignTotal, type Kpis, type RideRow } from "@/lib/ops/dashboard";
import { getPkrRate } from "@/lib/ops/money";

export const metadata: Metadata = { title: "Today | Taxi Saudi Arabia Admin" };
export const dynamic = "force-dynamic";

const sar = (n: number) => `SAR ${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
const VEH: Record<string, string> = { sedan: "Sedan", suv: "SUV", van: "Van", bus: "Coach", limousine: "VIP" };
const STATUS_LABEL: Record<string, string> = {
  new: "New", quoted: "Quote sent", confirmed: "Confirmed", assigned: "Driver assigned", completed: "Completed", cancelled: "Cancelled",
};
const STATUS_TONE: Record<string, string> = {
  new: "bg-slate-100 text-slate-700", quoted: "bg-amber-50 text-amber-700", confirmed: "bg-sky-50 text-sky-700",
  assigned: "bg-sky-50 text-sky-700", completed: "bg-emerald-50 text-emerald-700", cancelled: "bg-rose-50 text-rose-700",
};

function Pill({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[0.7rem] font-semibold ${tone}`}>{children}</span>;
}

function Pkr({ n, rate }: { n: number; rate: number | null }) {
  return rate ? <span className="block text-xs font-normal text-slate-400">PKR {Math.round(n * rate).toLocaleString("en-US")}</span> : null;
}

type Tone = "slate" | "green" | "amber" | "red" | "sky" | "violet" | "teal";
const TONES: Record<Tone, { chip: string; accent: string; glow: string; text: string }> = {
  green:  { chip: "from-emerald-400 to-emerald-600", accent: "linear-gradient(90deg,#34d399,#059669)", glow: "rgba(16,185,129,.45)", text: "text-emerald-700" },
  teal:   { chip: "from-teal-400 to-cyan-600",       accent: "linear-gradient(90deg,#2dd4bf,#0891b2)", glow: "rgba(13,148,136,.45)", text: "text-teal-700" },
  sky:    { chip: "from-sky-400 to-blue-600",        accent: "linear-gradient(90deg,#38bdf8,#2563eb)", glow: "rgba(14,165,233,.45)", text: "text-sky-700" },
  violet: { chip: "from-violet-400 to-fuchsia-600",  accent: "linear-gradient(90deg,#a78bfa,#c026d3)", glow: "rgba(139,92,246,.45)", text: "text-violet-700" },
  amber:  { chip: "from-amber-300 to-orange-500",    accent: "linear-gradient(90deg,#fcd34d,#f97316)", glow: "rgba(245,158,11,.45)", text: "text-amber-700" },
  red:    { chip: "from-rose-400 to-red-600",        accent: "linear-gradient(90deg,#fb7185,#dc2626)", glow: "rgba(244,63,94,.45)", text: "text-rose-700" },
  slate:  { chip: "from-slate-400 to-slate-600",     accent: "linear-gradient(90deg,#cbd5e1,#64748b)", glow: "rgba(100,116,139,.35)", text: "text-slate-700" },
};

/** Big, plain-language number card with a coloured accent. Numbers count up when the page opens. Every card with an href is a real link. */
function Stat({ icon: Icon, label, value, prefix, hint, tone = "slate", href, i = 0 }: {
  icon: React.ComponentType<{ className?: string }>; label: string; value: number; prefix?: string; hint?: React.ReactNode;
  tone?: Tone; href?: string; i?: number;
}) {
  const t = TONES[tone];
  const body = (
    <div className="crm-stat crm-rise flex h-full items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"
      style={{ ["--crm-accent" as string]: t.accent, ["--crm-glow" as string]: t.glow, ["--i" as string]: i }}>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${t.chip} text-white shadow-md`}><Icon className="h-5 w-5" /></span>
      <div className="min-w-0">
        <div className="text-[1.7rem] font-extrabold leading-tight tracking-tight text-slate-900"><CountUp value={value} prefix={prefix} /></div>
        <div className="text-sm font-semibold text-slate-600">{label}</div>
        {hint && <div className={`mt-0.5 text-xs font-medium ${t.text} opacity-80`}>{hint}</div>}
      </div>
    </div>
  );
  return href ? <Link href={href} className="group block h-full">{body}</Link> : <div className="h-full">{body}</div>;
}

function Money({ label, value, sub, tone = "text-slate-900", note, wash, icon: Icon, i = 0 }: {
  label: string; value: number | null; sub?: React.ReactNode; tone?: string; note?: string; wash: string;
  icon: React.ComponentType<{ className?: string }>; i?: number;
}) {
  return (
    <div className={`crm-stat crm-rise rounded-2xl border border-slate-200/80 bg-gradient-to-br ${wash} p-4 shadow-sm`} style={{ ["--i" as string]: i, ["--crm-accent" as string]: "transparent" }}>
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-semibold text-slate-600">{label}</div>
        <Icon className={`h-4 w-4 ${tone} opacity-70`} />
      </div>
      <div className={`mt-1 text-[1.7rem] font-extrabold tracking-tight ${tone}`}>{value == null ? "—" : <CountUp value={value} prefix="SAR " />}</div>
      {sub}
      {note && <div className="mt-1 text-xs text-slate-500">{note}</div>}
    </div>
  );
}

function RideList({ rows, empty }: { rows: RideRow[]; empty: string }) {
  if (rows.length === 0) return <p className="px-5 py-8 text-center text-sm text-slate-400">{empty}</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 hover:bg-slate-50">
          <div className="w-20 shrink-0">
            <div className="text-base font-bold text-slate-900">{r.trip_time ? r.trip_time.slice(0, 5) : "—"}</div>
            <div className="text-xs text-slate-400">{new Date(`${r.trip_date.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}</div>
          </div>
          <div className="min-w-0 flex-1 basis-60">
            <Link href={`/admin/quotations/${r.id}`} className="font-semibold text-slate-900 hover:text-emerald-700 hover:underline">{r.customer_name}</Link>
            <div className="truncate text-sm text-slate-500">{r.pickup_location} → {r.drop_location}</div>
            {r.day_note && <div className="text-xs text-slate-400">{r.day_note}</div>}
          </div>
          <div className="w-28 shrink-0 text-sm">
            <div className="text-slate-400">Vehicle</div>
            <div className="font-medium text-slate-700">{r.vehicle ? VEH[r.vehicle] ?? r.vehicle : "—"}</div>
          </div>
          <div className="w-32 shrink-0 text-sm">
            <div className="text-slate-400">Driver</div>
            {r.driver ? <div className="font-medium text-slate-700">{r.driver}</div> : <Pill tone="bg-amber-50 text-amber-700">Needs a driver</Pill>}
          </div>
          <div className="flex w-36 shrink-0 flex-col items-start gap-1">
            <Pill tone={STATUS_TONE[r.status] ?? "bg-slate-100 text-slate-700"}>{STATUS_LABEL[r.status] ?? r.status}</Pill>
            <Pill tone={r.payment_status === "paid" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}>
              {r.payment_status === "paid" ? "Paid" : "Not paid yet"}{r.quoted_price != null ? ` · ${sar(r.quoted_price)}` : ""}
            </Pill>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <a href={`https://wa.me/${r.customer_phone.replace(/[^0-9]/g, "")}`} target="_blank" rel="noreferrer" title="Open in WhatsApp Business" aria-label={`WhatsApp ${r.customer_name}`}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-emerald-300 hover:text-emerald-600"><WaBizIcon className="h-4 w-4" /></a>
            <Link href={`/admin/quotations/${r.id}`} className="inline-flex h-10 items-center rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700">Open</Link>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Compact list like a departures board: when, who, where, and what is still missing. */
function NextRides({ rows, today }: { rows: RideRow[]; today: string }) {
  if (!rows.length) return <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">No confirmed rides ahead yet.</p>;
  return (
    <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {rows.map((r) => {
        const date = r.trip_date.slice(0, 10);
        const left = Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
        return (
          <li key={r.id} className="group flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50">
            <CityThumb dropoff={r.drop_location} pickup={r.pickup_location} className="h-12 w-12" />
            <Link href={`/admin/quotations/${r.id}`} className="min-w-0 flex-1 basis-52">
              <b className="block text-slate-900"><bdi>{r.pickup_location}</bdi> → <bdi>{r.drop_location}</bdi></b>
              <span className="text-sm text-slate-600">{r.customer_name} · {new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}{r.trip_time ? `, ${r.trip_time.slice(0, 5)}` : ", time not set"}</span>
            </Link>
            <span className="flex flex-col items-end gap-1 text-xs font-bold">
              <span className={`rounded-full px-2.5 py-1 ${left <= 0 ? "bg-rose-600 text-white" : left === 1 ? "bg-amber-200 text-amber-950" : "bg-sky-100 text-sky-900"}`}>{left < 0 ? "Started" : left === 0 ? "Today" : left === 1 ? "Tomorrow" : `In ${left} days`}</span>
              {r.driver ? <span className="text-emerald-800">{r.driver}</span> : <span className="text-rose-700">No driver</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// Where each "needs attention" card sends you. Links use the list's real filters (view=…).
const ALERT_LINK: Record<string, string> = {
  no_driver: "/admin/quotations?view=upcoming", past_open: "/admin/quotations?view=confirmed", need_cost: "/admin/old-rides?tab=cost",
  unpaid: "/admin/quotations?view=unpaid", no_receipt: "/admin/quotations?view=paid", not_sent: "/admin/quotations?view=quotes", followup: "/admin/quotations?view=quotes",
};
const ALERT_URGENT = new Set(["no_driver", "past_open"]);

function MoneyBlock({ k, rate, fx }: { k: Kpis; rate: number | null; fx: ForeignTotal[] }) {
  const margin = k.costed_revenue - k.cost;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Money i={0} icon={CircleDollarSign} wash="from-emerald-50 via-white to-white" label="Money received" value={k.revenue} sub={<Pkr n={k.revenue} rate={rate} />} note={`SAR rides only: ${k.paid_count} completed & paid`} tone="text-emerald-700" />
        <Money i={1} icon={Wallet} wash="from-amber-50 via-white to-white" label="Still to collect" value={k.unpaid_total} sub={<Pkr n={k.unpaid_total} rate={rate} />} note={`${k.unpaid_completed} completed ride${k.unpaid_completed === 1 ? "" : "s"} not paid yet`} tone={k.unpaid_total ? "text-amber-600" : "text-slate-900"} />
        <Money i={2} icon={TrendingUp} wash="from-violet-50 via-white to-white" label="Profit (where driver cost is known)" value={k.costed_count ? margin : null} sub={k.costed_count ? <Pkr n={margin} rate={rate} /> : undefined}
          note={k.costed_count ? `Only ${k.costed_count} of ${k.completed} completed rides — ${sar(k.costed_revenue)} received − ${sar(k.cost)} driver cost` : "No ride has a driver cost yet"} tone={margin < 0 ? "text-rose-600" : "text-violet-700"} />
        <Money i={3} icon={Sparkles} wash="from-sky-50 via-white to-white" label="Your share of that profit" value={k.costed_count ? k.owner_share : null} sub={k.costed_count ? <Pkr n={k.owner_share} rate={rate} /> : undefined} note="After any partner split, same rides as profit" tone="text-sky-700" />
      </div>
      {fx.length > 0 && (
        <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          <strong className="text-slate-900">Also received in other currencies (not converted, not included above):</strong>{" "}
          {fx.map((f) => `${f.currency} ${f.total.toLocaleString("en-US", { maximumFractionDigits: 2 })} (${f.rides} ride${f.rides === 1 ? "" : "s"})`).join(" · ")}
        </p>
      )}
      {k.missing_cost > 0 && (
        <Link href="/admin/old-rides?tab=cost" className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 hover:bg-amber-100">
          <span><strong>{k.missing_cost} completed ride{k.missing_cost === 1 ? " has" : "s have"} no driver cost.</strong> Money received above includes them, but profit cannot be worked out until you enter what the driver was paid.</span>
          <span className="inline-flex shrink-0 items-center gap-1 font-semibold">Add costs <ArrowRight className="h-4 w-4" /></span>
        </Link>
      )}
    </div>
  );
}

const TABS = [
  { key: "today", label: "Today" }, { key: "tomorrow", label: "Tomorrow" }, { key: "week", label: "Next 7 days" },
  { key: "month", label: "Next 30 days" }, { key: "waiting", label: "Waiting for confirmation" },
] as const;

export default async function AdminDashboardPage({ searchParams }: { searchParams: Promise<{ range?: string; tab?: string }> }) {
  const sp = await searchParams;
  const rate = await getPkrRate();
  const [d, trend] = await Promise.all([getDashboard(rate), getTrend(6)]);
  const showAll = sp.range === "all";
  const k = showAll ? d.all : d.month;

  const dayPlus = (n: number) => new Date(new Date(`${d.today}T00:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10);
  const weekRides = d.upcomingRides.filter((r) => r.trip_date.slice(0, 10) <= dayPlus(7));
  const ahead = [...d.todayRides, ...d.tomorrowRides, ...d.upcomingRides];
  const weekTotal = d.todayRides.length + d.tomorrowRides.length + weekRides.length;
  const tab = (TABS.find((t) => t.key === sp.tab)?.key ?? "today") as (typeof TABS)[number]["key"];
  const counts: Record<(typeof TABS)[number]["key"], number> = {
    today: d.todayRides.length, tomorrow: d.tomorrowRides.length, week: weekRides.length, month: d.upcomingRides.length, waiting: d.openQuotesUpcoming.length,
  };
  const tabRows = { today: d.todayRides, tomorrow: d.tomorrowRides, week: weekRides, month: d.upcomingRides, waiting: d.openQuotesUpcoming }[tab];
  const tabEmpty = { today: "No rides today.", tomorrow: "No rides tomorrow.", week: "No confirmed rides in the next 7 days.", month: "No confirmed rides in the next 30 days.", waiting: "No quotations waiting for a customer reply." }[tab];

  const todayLabel = new Date(`${d.today}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const owedTotal = d.owed.reduce((a, o) => a + o.outstanding, 0);
  const hour = Number(new Date().toLocaleString("en-GB", { timeZone: "Asia/Riyadh", hour: "2-digit", hour12: false }));
  const greet = hour < 5 ? "Working late" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const trendQuotes = trend.reduce((a, t) => a + t.quotes, 0);
  const trendWon = trend.reduce((a, t) => a + t.won, 0);
  const winRate = trendQuotes ? Math.round((trendWon / trendQuotes) * 100) : null;
  // The "Do these now" list above already covers rides to close, drivers, receipts, PDFs and follow-ups.
  const alerts = d.alerts.filter((a) => a.key === "need_cost" || a.key === "unpaid");

  return (
    <div className="mx-auto max-w-7xl space-y-8 pb-10">
      {/* header */}
      <section className="crm-hero relative overflow-hidden rounded-3xl p-6 pb-28 text-white shadow-xl shadow-emerald-900/20 md:p-8 md:pb-28">
        <TravelScene hour={hour} />
        <div className="crm-blob pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-emerald-300/25 blur-3xl" />
        <div className="crm-blob pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-sky-300/20 blur-3xl" style={{ animationDelay: "-4s" }} />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <LiveBar light />
            <h1 className="crm-keep mt-3 text-2xl font-extrabold tracking-tight text-white md:text-3xl">{greet}. Here is your day.</h1>
            <p className="mt-1 text-sm text-emerald-50/90">{todayLabel} (Riyadh time){!rate && <span className="ml-2 text-amber-200">· PKR rate not set</span>}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/quotations/new" className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-emerald-800 shadow-lg shadow-emerald-950/20 transition hover:-translate-y-0.5 hover:shadow-xl"><Plus className="h-4 w-4" /> New Quotation</Link>
            <Link href="/admin/desk" className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"><ClipboardPaste className="h-4 w-4" /> Paste a chat</Link>
            <Link href="/admin/upcoming" className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"><Inbox className="h-4 w-4" /> Leads</Link>
          </div>
        </div>
        <HeroNumbers week={weekTotal} received={d.month.revenue} />
      </section>

      <TodayQueue />

      {/* next rides, with a countdown */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><span className="h-5 w-1.5 rounded-full bg-gradient-to-b from-emerald-400 to-teal-600" />Next rides <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-900">{ahead.length + d.laterCount}</span></h2>
          <Link href="/admin/calendar" className="text-sm font-semibold text-emerald-700 hover:underline">Calendar</Link>
        </div>
        <NextRides rows={ahead.slice(0, 6)} today={d.today} />
      </section>

      <details open={!!sp.range} className="group rounded-2xl border border-slate-200 bg-white/80 shadow-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 hover:bg-white">
          <span><b className="block text-slate-900">Money</b><span className="text-sm text-slate-600">Received, still to collect, profit and charts</span></span>
          <ChevronDown className="h-5 w-5 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
        </summary>
        <div className="space-y-6 border-t border-slate-100 p-5">
      {/* 4 — money */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><span className="h-5 w-1.5 rounded-full bg-gradient-to-b from-emerald-400 to-teal-600" />Money — completed rides</h2>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-sm font-semibold shadow-sm">
            <Link href="/admin?range=month" className={`rounded-lg px-4 py-1.5 ${!showAll ? "bg-emerald-600 text-white" : "text-slate-600 hover:text-slate-900"}`}>This month</Link>
            <Link href="/admin?range=all" className={`rounded-lg px-4 py-1.5 ${showAll ? "bg-emerald-600 text-white" : "text-slate-600 hover:text-slate-900"}`}>All time</Link>
          </div>
        </div>
        <p className="text-sm text-slate-500">{showAll ? "Every completed ride so far." : "Rides whose trip date is this month."} Revenue only counts rides marked <strong>Paid</strong>.</p>
        <MoneyBlock k={k} rate={rate} fx={showAll ? d.foreignAll : d.foreignMonth} />
      </section>

      {/* trends */}
      {trend.length > 0 && (
        <section className="grid gap-4 lg:grid-cols-5">
          <div className="crm-rise rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900"><TrendingUp className="h-4 w-4 text-emerald-600" /> Money, last 6 months</h2>
              <div className="flex items-center gap-3 text-xs font-semibold text-slate-500">
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Received</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-violet-600" /> Profit</span>
              </div>
            </div>
            <MoneyTrend data={trend} />
            <p className="text-xs text-slate-400">SAR rides by trip month. Profit only counts rides where the driver cost is entered.</p>
          </div>
          <div className="crm-rise rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-2" style={{ ["--i" as string]: 1 }}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900"><Sparkles className="h-4 w-4 text-sky-600" /> Quotes that became bookings</h2>
              {winRate != null && <span className="rounded-full bg-gradient-to-r from-sky-500 to-amber-500 px-3 py-1 text-xs font-bold text-white">{winRate}% booked</span>}
            </div>
            <QuoteTrend data={trend} />
            <p className="text-xs text-slate-400">{trendWon} of {trendQuotes} quotations in 6 months were confirmed. Blue: quotations made, orange: became bookings.</p>
          </div>
        </section>
      )}

      {/* 2 — what needs doing */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><span className="h-5 w-1.5 rounded-full bg-gradient-to-b from-rose-400 to-amber-500" />Books to finish</h2>
        {alerts.length === 0 ? (
          <p className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-700"><CheckCircle2 className="h-5 w-5" /> Every completed ride has its payment and driver cost.</p>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {alerts.map((a, idx) => {
              const urgent = ALERT_URGENT.has(a.key);
              return (
                <div key={a.key} style={{ ["--i" as string]: idx }} className={`crm-rise relative overflow-hidden rounded-2xl border border-l-4 bg-white p-4 shadow-sm transition hover:shadow-md ${urgent ? "border-rose-200 border-l-rose-500 bg-gradient-to-r from-rose-50/70 to-white" : "border-slate-200 border-l-amber-400"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className={`relative mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white shadow-sm bg-gradient-to-br ${urgent ? "from-rose-400 to-red-600" : "from-amber-300 to-orange-500"}`}><AlertTriangle className="h-4 w-4" />{urgent && <span className="crm-live-dot absolute -right-1 -top-1 text-rose-500" />}</span>
                      <div>
                        <div className="font-bold text-slate-900">{a.label} <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-bold ${urgent ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"}`}>{a.items.length}</span></div>
                        <div className="text-sm text-slate-500">{a.hint}</div>
                      </div>
                    </div>
                    <Link href={ALERT_LINK[a.key] ?? "/admin/quotations"} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline">View all <ArrowRight className="h-3.5 w-3.5" /></Link>
                  </div>
                  <ul className="mt-3 space-y-1.5 text-sm">
                    {a.items.slice(0, 4).map((i) => (
                      <li key={i.id} className="flex flex-wrap gap-x-2"><Link href={`/admin/quotations/${i.id}`} className="font-mono text-xs font-bold text-emerald-700 hover:underline">{i.ref}</Link><span className="text-slate-600">{i.text}</span></li>
                    ))}
                    {a.items.length > 4 && <li className="text-xs text-slate-400">+ {a.items.length - 4} more</li>}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>

        </div>
      </details>

      <details open={!!sp.tab} className="group rounded-2xl border border-slate-200 bg-white/80 shadow-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 hover:bg-white">
          <span><b className="block text-slate-900">Full schedule</b><span className="text-sm text-slate-600">Today, tomorrow, next 7 and 30 days, waiting for confirmation</span></span>
          <ChevronDown className="h-5 w-5 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
        </summary>
        <div className="space-y-6 border-t border-slate-100 p-5">
      {/* 3 — schedule */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><span className="h-5 w-1.5 rounded-full bg-gradient-to-b from-emerald-400 to-teal-600" />Ride schedule</h2>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-3 pt-3">
            {TABS.map((t) => (
              <Link key={t.key} href={`/admin?tab=${t.key}`} scroll={false}
                className={`-mb-px whitespace-nowrap rounded-t-lg border-b-2 px-4 py-2.5 text-sm font-semibold ${tab === t.key ? "border-emerald-600 bg-gradient-to-b from-white to-emerald-50 text-emerald-700" : "border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>
                {t.label} <span className={`ml-1 rounded-full px-2 py-0.5 text-xs ${tab === t.key ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{counts[t.key]}</span>
              </Link>
            ))}
          </div>
          <RideList rows={tabRows} empty={tabEmpty} />
          {tab === "month" && d.laterCount > 0 && (
            <div className="border-t border-slate-100 px-5 py-3 text-sm text-slate-500">{d.laterCount} more confirmed ride{d.laterCount === 1 ? "" : "s"} further ahead — <Link href="/admin/quotations?view=upcoming" className="font-semibold text-emerald-700 hover:underline">see all upcoming</Link></div>
          )}
        </div>
      </section>

      {/* 1 — what is coming */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><span className="h-5 w-1.5 rounded-full bg-gradient-to-b from-emerald-400 to-teal-600" />What is coming up</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat i={0} icon={CalendarCheck} label="Rides today" value={counts.today} tone="green" href="/admin/quotations?view=confirmed&preset=today" />
          <Stat i={1} icon={CalendarClock} label="Rides tomorrow" value={counts.tomorrow} tone="sky" href="/admin/quotations?view=confirmed&preset=tomorrow" />
          <Stat i={2} icon={CalendarDays} label="Rides in the next 7 days" value={counts.today + counts.tomorrow + weekRides.length} hint="including today and tomorrow" tone="violet" href="/admin/quotations?view=confirmed&preset=week" />
          <Stat i={3} icon={UserX} label="Upcoming rides with no driver" value={d.noDriverUpcoming} tone={d.noDriverUpcoming ? "amber" : "green"} hint={d.noDriverUpcoming ? "Assign a driver" : "All covered"} href="/admin/quotations?view=upcoming" />
        </div>
      </section>

        </div>
      </details>

      {/* 5–6 — less urgent numbers, folded so the page stays calm. One click opens them. */}
      <details className="group rounded-2xl border border-slate-200 bg-white/80 shadow-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-slate-700 hover:text-slate-900">
          <span>More: ride history, website enquiries, losses and driver balances</span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-500 group-open:hidden">Show</span>
          <span className="hidden rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-500 group-open:inline">Hide</span>
        </summary>
        <div className="space-y-6 border-t border-slate-100 p-5">
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><span className="h-5 w-1.5 rounded-full bg-gradient-to-b from-emerald-400 to-teal-600" />Ride history</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat i={0} icon={CheckCircle2} label="Completed rides" value={d.all.completed} hint={`${d.month.completed} this month`} tone="green" href="/admin/quotations?view=completed" />
          <Stat i={1} icon={CircleDollarSign} label="Paid rides" value={d.all.paid_count} tone="teal" href="/admin/quotations?view=paid" />
          <Stat i={2} icon={AlertTriangle} label="Cancelled rides" value={d.all.cancelled} tone="red" href="/admin/quotations?view=cancelled" />
          <Stat i={3} icon={Wallet} label="Drivers owe you" value={owedTotal} prefix="SAR " tone={owedTotal ? "amber" : "slate"} hint="Open Drivers for details" href="/admin/drivers" />
        </div>
      </section>

      {/* 6 — enquiries + losses */}
      <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900"><Inbox className="h-4 w-4 text-emerald-600" /> New website enquiries <span className="text-slate-400">({d.leadsTotal7d} this week)</span></h2>
            <Link href="/admin/leads" className="text-sm font-semibold text-emerald-700 hover:underline">Lead inbox</Link>
          </div>
          {d.leads.length === 0 ? <p className="text-sm text-slate-400">None waiting.</p> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {d.leads.map((l) => {
                const qs = new URLSearchParams({
                  name: l.customer_name ?? "", phone: l.customer_phone ?? "", pickup: l.origin ?? "", drop: l.destination ?? "", date: (l.trip_date ?? "").slice(0, 10), time: (l.trip_date ?? "").slice(11, 16), vehicle: l.vehicle_type ?? "",
                });
                return (
                  <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0 flex-1 basis-40">
                      <div className="font-semibold text-slate-900">{l.customer_name ?? "No name"} <span className="font-normal text-slate-400">· {l.created_at.slice(0, 10)}</span></div>
                      <div className="truncate text-slate-500">{l.origin} → {l.destination}{l.trip_date ? ` · ${l.trip_date.slice(0, 10)}` : ""}{l.vehicle_type ? ` · ${l.vehicle_type}` : ""}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {l.customer_phone && <a className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-emerald-300 hover:text-emerald-600" href={`https://wa.me/${l.customer_phone.replace(/[^0-9]/g, "")}`} target="_blank" rel="noreferrer" title="WhatsApp" aria-label={`WhatsApp ${l.customer_name ?? "customer"}`}><WaBizIcon className="h-4 w-4" /></a>}
                      <Link className="inline-flex h-10 items-center rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700" href={`/admin/quotations/new?${qs}`}>Quote</Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-base font-semibold text-slate-900">Rides that lost money</h2>
          {d.lossRides.length === 0 ? <p className="text-sm text-slate-400">None recorded.</p> : (
            <ul className="space-y-2 text-sm">
              {d.lossRides.map((l) => (
                <li key={l.id} className="flex justify-between gap-3">
                  <span><Link href={`/admin/quotations/${l.id}`} className="font-mono text-xs font-bold text-emerald-700 hover:underline">{l.ref}</Link> <span className="text-slate-600">{l.customer} · {l.trip_date}</span></span>
                  <span className="font-semibold text-rose-600">−{sar(l.loss)}</span>
                </li>
              ))}
            </ul>
          )}
          {d.owed.length > 0 && (
            <>
              <h2 className="mb-2 mt-6 text-base font-semibold text-slate-900">Driver balances</h2>
              <ul className="space-y-1.5 text-sm">
                {d.owed.map((o) => (
                  <li key={o.name} className="flex justify-between gap-3">
                    <span className="font-medium text-slate-800">{o.name}</span>
                    <span className="text-slate-500">{o.outstanding > 0 ? `owes you ${sar(o.outstanding)}` : `you owe ${sar(-o.outstanding)}`}{rate ? ` · PKR ${Math.round(Math.abs(o.outstanding) * rate).toLocaleString("en-US")}` : ""}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
        </div>
      </details>
    </div>
  );
}
