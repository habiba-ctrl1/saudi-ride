"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, BellRing, Check, CheckCircle2, FileText, Flag, Flame, HeartHandshake, Loader2, Mail, PhoneCall, Receipt, RefreshCw, Send, UserPlus } from "lucide-react";
import { toast } from "sonner";
import type { QueueItem, QueueKind } from "@/lib/ops/queue-shared";
import { buildNudgeMessage } from "@/lib/ops/upcoming-message";
import { WaBiz } from "@/components/admin/crm/WaBiz";
import { CityThumb } from "@/components/admin/crm/visuals";
import { crmPost, errText, useCrm, type CrmDoc } from "@/components/admin/crm/CrmActions";

export const KIND: Record<QueueKind, { label: string; group: string; tone: string; soft: string; icon: typeof Send }> = {
  price: { label: "Needs a price", group: "Give a price", tone: "from-rose-500 to-orange-500", soft: "bg-rose-50 text-rose-700", icon: Flame },
  reply: { label: "Wrote an email", group: "Answer", tone: "from-sky-500 to-blue-600", soft: "bg-sky-50 text-sky-700", icon: Mail },
  ride_done: { label: "Ride finished? Send receipt", group: "Send receipt", tone: "from-emerald-500 to-teal-600", soft: "bg-emerald-50 text-emerald-700", icon: Flag },
  receipt: { label: "Receipt not sent", group: "Send receipt", tone: "from-emerald-500 to-teal-600", soft: "bg-emerald-50 text-emerald-700", icon: Receipt },
  pdf: { label: "PDF not sent", group: "Send PDF", tone: "from-violet-500 to-fuchsia-600", soft: "bg-violet-50 text-violet-700", icon: FileText },
  driver: { label: "No driver yet", group: "Assign driver", tone: "from-amber-400 to-orange-500", soft: "bg-amber-50 text-amber-800", icon: UserPlus },
  followup: { label: "No answer yet", group: "Follow up", tone: "from-sky-400 to-cyan-600", soft: "bg-sky-50 text-sky-700", icon: BellRing },
};
const GROUPS = ["Give a price", "Answer", "Send receipt", "Send PDF", "Assign driver", "Follow up"];

export const toDoc = (i: QueueItem): CrmDoc => ({
  id: i.id, ref: i.ref, name: i.name, phone: i.phone, email: i.email, price: i.price, currency: i.currency, paid: i.paid,
  route: [i.pickup, i.dropoff].filter(Boolean).join(" → "), sent_at: i.sent_at, sent_via: i.sent_via, completed: i.kind === "receipt",
});

export function whenText(i: Pick<QueueItem, "days_left" | "trip_date" | "trip_time">): string {
  if (!i.trip_date) return "No date yet";
  const d = i.days_left ?? 0;
  const day = d === 0 ? "Today" : d === 1 ? "Tomorrow" : d === -1 ? "Yesterday" : new Date(`${i.trip_date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  return `${day}${i.trip_time ? `, ${i.trip_time}` : ""}`;
}

const act = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition disabled:opacity-40";
const main = `${act} bg-emerald-600 text-white shadow-sm`;
const plain = `${act} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;

/** The one or two buttons that finish this item. Used on the Today page and in the popup. */
export function QueueButtons({ i, onDone, onLeave }: { i: QueueItem; onDone: (key: string) => void; onLeave?: () => void }) {
  const { openPdf, openReceipt, refresh } = useCrm();
  const [busy, setBusy] = useState(false);
  async function note(url: string, body: unknown, msg: string) {
    setBusy(true);
    try { await crmPost(url, body); toast.success(msg); onDone(i.key); void refresh(); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  }
  const lead = `/api/admin/upcoming/${i.id}`;
  const wa = i.phone ? <WaBiz phone={i.phone} className={plain}><span className="sr-only sm:not-sr-only">Chat</span></WaBiz> : null;
  switch (i.kind) {
    case "price": return (<>
      <Link href={`/admin/upcoming?lead=${i.id}`} onClick={onLeave} className={main}><Send className="h-4 w-4" /> Send price</Link>{wa}
      <button type="button" className={plain} disabled={busy} onClick={() => note(lead, { action: "contacted" }, `${i.name}: marked as contacted`)}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <PhoneCall className="h-4 w-4" />} Contacted</button>
    </>);
    case "reply": return (<>
      <a href={`https://mail.google.com/mail/u/0/#search/${encodeURIComponent(`from:${i.email ?? ""}`)}`} target="_blank" rel="noreferrer" className={main}><Mail className="h-4 w-4" /> Open in Gmail</a>{wa}
      <button type="button" className={plain} disabled={busy} onClick={() => note(lead, { action: "email_seen" }, "Marked as answered")}><Check className="h-4 w-4" /> Answered</button>
    </>);
    case "ride_done": return <><button type="button" className={main} onClick={() => { onLeave?.(); openReceipt(toDoc(i)); }}><Receipt className="h-4 w-4" /> Send receipt</button>{wa}</>;
    case "receipt": return <><button type="button" className={main} onClick={() => { onLeave?.(); openReceipt(toDoc(i)); }}><Receipt className="h-4 w-4" /> Send receipt</button>{wa}</>;
    case "pdf": return <><button type="button" className={main} onClick={() => { onLeave?.(); openPdf(toDoc(i)); }}><FileText className="h-4 w-4" /> See &amp; send PDF</button>{wa}</>;
    case "driver": return <><Link href={`/admin/quotations/${i.id}`} onClick={onLeave} className={main}><UserPlus className="h-4 w-4" /> Assign driver</Link>{wa}</>;
    case "followup": return i.phone ? (
      <WaBiz phone={i.phone} className={main} onOpen={() => void (i.is_lead ? note(lead, { action: "nudged" }, `${i.name}: follow-up saved`) : note(`/api/admin/quotations/${i.id}/whatsapp-sent`, { template: "followup" }, `${i.name}: follow-up saved`))}
        text={buildNudgeMessage({ customer_name: i.name, pickup: i.pickup, dropoff: i.dropoff, trip_date: i.trip_date, trip_time: i.trip_time, trip_type: null, passengers: null, luggage: null, missing: [] }, i.price != null ? `${i.lang === "ar" ? "السعر" : "Price"}: ${i.currency} ${i.price.toLocaleString("en-US")}` : null, i.lang)}>Follow up</WaBiz>
    ) : <Link href={i.is_lead ? `/admin/leads/${i.id}` : `/admin/quotations/${i.id}`} onClick={onLeave} className={main}>Open</Link>;
  }
}

export function TodayQueue() {
  const { queue, queueError, refresh, gmail, checkGmail, checkingGmail } = useCrm();
  const [group, setGroup] = useState("all");
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [all, setAll] = useState(false);
  const calm = useReducedMotion();
  const items = (queue?.items ?? []).filter((i) => !gone.has(i.key));
  const active = group !== "all" && items.some((i) => KIND[i.kind].group === group) ? group : "all";
  const shown = items.filter((i) => active === "all" || KIND[i.kind].group === active);
  const list = all ? shown : shown.slice(0, 8);

  return (
    <section className="space-y-3" aria-label="What to do now">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><span className="h-5 w-1.5 rounded-full bg-gradient-to-b from-rose-400 to-amber-500" />Do these now {queue && <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-white">{items.length}</span>}</h2>
        <button type="button" onClick={() => checkGmail(true)} disabled={checkingGmail} title={gmail?.error ?? "Look for new customer emails now"}
          className={`inline-flex min-h-10 items-center gap-2 rounded-xl border bg-white px-3 text-xs font-semibold ${gmail && !gmail.ok ? "border-rose-200 text-rose-700" : "border-slate-200 text-slate-600"}`}>
          {checkingGmail ? <Loader2 className="h-4 w-4 animate-spin" /> : gmail && !gmail.ok ? <AlertTriangle className="h-4 w-4" /> : <Mail className="h-4 w-4 text-rose-500" />}
          {checkingGmail ? "Checking Gmail" : gmail ? (gmail.ok ? "Gmail connected" : gmail.configured ? "Gmail problem" : "Gmail not connected") : "Check Gmail"}
        </button>
      </div>

      {queueError && <p className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><AlertTriangle className="h-4 w-4 shrink-0" /> {queueError} <button type="button" onClick={() => refresh()} className="ml-auto inline-flex items-center gap-1 font-bold underline"><RefreshCw className="h-3.5 w-3.5" /> Try again</button></p>}
      {!queue && !queueError && <div className="space-y-2" aria-busy="true">{[0, 1, 2].map((k) => <div key={k} className="h-20 animate-pulse rounded-2xl bg-white ring-1 ring-slate-200" />)}</div>}

      {items.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {["all", ...GROUPS].map((g) => {
            const n = g === "all" ? items.length : items.filter((i) => KIND[i.kind].group === g).length;
            return n ? <button key={g} type="button" aria-pressed={active === g} onClick={() => setGroup(g)} className={`min-h-10 shrink-0 rounded-xl px-3.5 text-sm font-semibold ${active === g ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-600"}`}>{g === "all" ? "Everything" : g} <span className="opacity-70">{n}</span></button> : null;
          })}
        </div>
      )}

      {queue && items.length === 0 && (
        <div className="flex items-center gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5"><span className="crm-send flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white"><CheckCircle2 className="h-6 w-6" /></span><div><p className="font-bold text-emerald-900">All done</p><p className="text-sm text-emerald-800">Every lead has a price, and every PDF and receipt is sent.</p></div></div>
      )}

      <ul className="space-y-2">
        <AnimatePresence initial={false}>
          {list.map((i, n) => {
            const k = KIND[i.kind];
            return (
              <motion.li key={i.key} layout={!calm} initial={calm ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={calm ? { opacity: 0 } : { opacity: 0, x: 80 }} transition={{ duration: 0.3, delay: calm ? 0 : Math.min(n, 8) * 0.03 }}
                className={`group flex flex-wrap items-center gap-3 rounded-2xl border bg-white p-3 shadow-sm transition-shadow hover:shadow-md ${i.urgent ? "border-rose-200" : "border-slate-200"}`}>
                <span className="relative">
                  <CityThumb dropoff={i.dropoff} pickup={i.pickup} />
                  <span className={`absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br text-white ring-2 ring-white ${k.tone} ${i.urgent ? "crm-hot" : ""}`}><k.icon className="h-3.5 w-3.5" /></span>
                </span>
                <div className="min-w-0 flex-1 basis-52">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="font-bold text-slate-900">{i.name}</span><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${k.soft}`}>{k.label}</span></div>
                  <p className="truncate text-sm text-slate-600">{i.pickup || "Pickup?"} → {i.dropoff || "Drop-off?"}</p>
                  <p className="text-xs text-slate-500"><b className={i.urgent ? "text-rose-700" : "text-slate-700"}>{whenText(i)}</b>{i.price != null ? ` · ${i.currency} ${i.price.toLocaleString("en-US")}` : ""}{i.note ? ` · ${i.note}` : ""}</p>
                </div>
                <div className="flex w-full flex-wrap gap-2 sm:w-auto"><QueueButtons i={i} onDone={(key) => setGone((s) => new Set(s).add(key))} /></div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      {shown.length > 8 && <button type="button" className={`${plain} w-full`} onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show ${shown.length - 8} more`}</button>}

      {!!queue?.missed && (
        <Link href="/admin/upcoming?tab=missed" className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm hover:border-slate-300">
          <HeartHandshake className="h-5 w-5 shrink-0 text-violet-600" /><span className="flex-1"><b className="text-slate-900">{queue.missed} missed leads.</b> Their travel date passed without a price. Send a short sorry message, or close them.</span><span className="font-semibold text-emerald-700">Open</span>
        </Link>
      )}
    </section>
  );
}
