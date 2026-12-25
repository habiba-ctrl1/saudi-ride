"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Copy, Download, ExternalLink, FileText, Loader2, Mail, Receipt, Send, Share2, Star, X } from "lucide-react";
import type { WorkQueue } from "@/lib/ops/queue-shared";
import { buildPdfMessage, buildReviewMessage, guessLang } from "@/lib/ops/upcoming-message";
import { openWaBusiness } from "@/lib/wa-business";
import { stampKsa as stamp } from "@/lib/ops/stamp";
import { WaBiz, WaBizIcon } from "@/components/admin/crm/WaBiz";
import { Confetti } from "@/components/admin/crm/visuals";

export type CrmDriver = { id: string; name: string; phone: string | null; kind: "main" | "local"; default_share_pct: number };
/** A booking as the PDF and receipt windows need it. */
export type CrmDoc = {
  id: string; ref: string; name: string; phone: string | null; email: string | null; price: number | null; currency: string;
  route?: string; sent_at?: string | null; sent_via?: string | null; paid?: number | null; completed?: boolean; justCreated?: boolean; confirmed?: boolean; receipt_sent_at?: string | null; invited?: boolean;
};

export async function crmPost(url: string, body: unknown, method = "POST") {
  // keepalive: on a phone the click may switch to WhatsApp at the same moment; the note must still be saved.
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j;
}
export const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");

export { stampKsa as stamp } from "@/lib/ops/stamp";

type Gmail = { ok: boolean; configured: boolean; added: number; replies: number; error?: string; at: string };
type Ctx = {
  queue: WorkQueue | null; queueError: string | null; gmail: Gmail | null; checkingGmail: boolean;
  refresh: () => Promise<void>; checkGmail: (force?: boolean) => Promise<void>;
  openPdf: (d: CrmDoc) => void; openReceipt: (d: CrmDoc) => void; celebrate: () => void;
};
const CrmContext = createContext<Ctx | null>(null);
export function useCrm(): Ctx {
  const c = useContext(CrmContext);
  if (!c) throw new Error("useCrm needs <CrmActions> above it");
  return c;
}

const POLL_MS = 120_000;
const GMAIL_MS = 5 * 60_000;

/** Shared brain of the CRM: the live work queue, the Gmail check, and the PDF / receipt windows any page can open. */
export function CrmActions({ children, initialQueue = null, live = true }: { children: React.ReactNode; initialQueue?: WorkQueue | null; live?: boolean }) {
  const router = useRouter();
  const [queue, setQueue] = useState<WorkQueue | null>(initialQueue);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [gmail, setGmail] = useState<Gmail | null>(null);
  const [checkingGmail, setChecking] = useState(false);
  const [pdf, setPdf] = useState<CrmDoc | null>(null);
  const [receipt, setReceipt] = useState<CrmDoc | null>(null);
  const [fire, setFire] = useState(0);
  const known = useRef<Set<string> | null>(null);

  const refresh = useCallback(async () => {
    if (!live) return;
    try {
      const r = await fetch("/api/admin/queue", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Could not load your list");
      const q = j as WorkQueue;
      // Tell her about new work once, as a small message, not a window that jumps in front of her.
      if (known.current) {
        const fresh = q.items.filter((i) => !known.current!.has(i.key) && (i.kind === "price" || i.kind === "reply" || i.kind === "ride_done"));
        if (fresh.length) {
          const f = fresh[0];
          toast(fresh.length > 1 ? `${fresh.length} new things to do` : f.kind === "price" ? `New lead: ${f.name}` : f.kind === "reply" ? `${f.name} sent an email` : `Ride finished? ${f.name}`,
            { description: [f.pickup, f.dropoff].filter(Boolean).join(" → ") || undefined, action: { label: "Show", onClick: () => router.push("/admin") } });
        }
      }
      known.current = new Set(q.items.map((i) => i.key));
      setQueue(q); setQueueError(null);
    } catch (e) { setQueueError(errText(e)); }
  }, [live, router]);

  const checkGmail = useCallback(async (force = false) => {
    if (!live) return;
    setChecking(true);
    try {
      const g = (await crmPost("/api/admin/gmail", { force })) as Gmail;
      setGmail(g);
      if (g.added || g.replies) await refresh();
      if (force) {
        if (!g.ok) toast.error("Gmail could not be checked", { description: g.error });
        else toast.success(g.added || g.replies ? `${g.added} new enquiries, ${g.replies} replies` : "No new customer emails");
      }
    } catch (e) { if (force) toast.error(errText(e)); } finally { setChecking(false); }
  }, [live, refresh]);

  useEffect(() => {
    if (!live) return;
    const visible = () => document.visibilityState === "visible";
    void refresh().then(() => checkGmail());
    const a = setInterval(() => { if (visible()) void refresh(); }, POLL_MS);
    const b = setInterval(() => { if (visible()) void checkGmail(); }, GMAIL_MS);
    return () => { clearInterval(a); clearInterval(b); };
  }, [live, refresh, checkGmail]);

  const changed = useCallback(() => { router.refresh(); void refresh(); }, [router, refresh]);
  const celebrate = useCallback(() => setFire((n) => n + 1), []);
  const value = useMemo<Ctx>(() => ({ queue, queueError, gmail, checkingGmail, refresh, checkGmail, openPdf: setPdf, openReceipt: setReceipt, celebrate }), [queue, queueError, gmail, checkingGmail, refresh, checkGmail, celebrate]);

  return (
    <CrmContext.Provider value={value}>
      {children}
      {pdf && <PdfWindow key={pdf.id} doc={pdf} onClose={() => setPdf(null)} onChanged={changed} celebrate={celebrate} />}
      {receipt && <ReceiptWindow key={receipt.id} doc={receipt} onClose={() => setReceipt(null)} onChanged={changed} celebrate={celebrate} />}
      <Confetti fire={fire} />
    </CrmContext.Provider>
  );
}

// ── shared look ──────────────────────────────────────────────────────────────────────────────
export const btn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:opacity-40";
export const primary = `${btn} bg-emerald-600 text-white shadow-sm hover:bg-emerald-700`;
export const soft = `${btn} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
export const green = `${btn} bg-[#25D366] text-white shadow-sm hover:brightness-95`;
export const field = "mt-1 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Popup with Escape, click-outside, focus on open and focus back on close. */
export function CrmWindow({ title, sub, tone = "crm-hero", icon, onClose, children, wide }: { title: string; sub?: React.ReactNode; tone?: string; icon?: React.ReactNode; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
      if (e.key !== "Tab" || !box.current) return;
      const f = [...box.current.querySelectorAll<HTMLElement>("a[href],button:not(:disabled),input:not(:disabled),select,textarea,iframe,summary")];
      if (!f.length) return;
      if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === box.current)) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); before?.focus?.(); };
  }, []);
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4">
      <div className="crm-fade absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={onClose} />
      <div ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className={`crm-pop relative flex max-h-[95dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl outline-none sm:rounded-3xl ${wide ? "max-w-4xl" : "max-w-lg"}`}>
        <div className={`${tone} flex shrink-0 items-start gap-3 px-5 py-4 text-white`}>
          {icon && <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">{icon}</span>}
          <div className="min-w-0 flex-1"><h2 className="text-lg font-extrabold leading-tight">{title}</h2>{sub && <p className="mt-0.5 text-xs text-white/85">{sub}</p>}</div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full text-white hover:bg-white/15"><X className="h-5 w-5" /></button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

function AddEmail({ id, onSaved, why }: { id: string; onSaved: (e: string) => void; why: string }) {
  const [v, setV] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try { await crmPost(`/api/admin/quotations/${id}/contact`, { customer_email: v.trim() }, "PATCH"); onSaved(v.trim()); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  }
  return (
    <form className="flex w-full flex-wrap items-end gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <label className="min-w-[13rem] flex-1 text-xs font-semibold text-amber-900">{why}<input type="email" className={field} value={v} onChange={(e) => setV(e.target.value)} placeholder="customer@email.com" /></label>
      <button className={primary} disabled={busy || !EMAIL.test(v.trim())}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Save email</button>
    </form>
  );
}

const FLOW = ["Details", "PDF sent", "Confirmed", "Receipt", "Review"];
/** Where this booking stands, shown on top of the PDF and receipt windows. `done` = finished steps. */
function FlowSteps({ done }: { done: number }) {
  return (
    <ol className="mb-4 flex" aria-label="Steps of this booking">
      {FLOW.map((t, i) => (
        <li key={t} aria-current={i === done ? "step" : undefined} className="relative flex flex-1 flex-col items-center gap-1 text-center text-[11px] font-semibold">
          {i > 0 && <span className={`absolute right-1/2 top-3.5 h-0.5 w-full transition-colors duration-500 ${i <= done ? "bg-emerald-500" : "bg-slate-200"}`} />}
          <span className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-colors duration-500 ${i < done ? "bg-emerald-600 text-white" : i === done ? "bg-amber-300 text-amber-950 ring-4 ring-amber-100" : "bg-slate-200 text-slate-600"}`}>{i < done ? <CheckCircle2 className="h-4 w-4" /> : i + 1}</span>
          <span className={i <= done ? "text-slate-900" : "text-slate-600"}>{t}</span>
        </li>
      ))}
    </ol>
  );
}

// ── Quotation PDF: look at it, send it, see that it went ─────────────────────────────────────
function PdfWindow({ doc, onClose, onChanged, celebrate }: { doc: CrmDoc; onClose: () => void; onChanged: () => void; celebrate: () => void }) {
  const [email, setEmail] = useState(doc.email ?? "");
  const [busy, setBusy] = useState<"email" | "wa" | "confirm" | null>(null);
  const [sent, setSent] = useState<{ how: string; at: string } | null>(doc.sent_at ? { how: doc.sent_via === "whatsapp" ? "on WhatsApp" : doc.sent_via === "email" ? "by email" : "", at: stamp(doc.sent_at) } : null);
  const [now, setNow] = useState(false); // sent in this window
  const [askWa, setAskWa] = useState(false);
  const [confirmed, setConfirmed] = useState(!!doc.confirmed);
  const [err, setErr] = useState("");
  const [phone, setPhone] = useState(false);
  useEffect(() => { setPhone(/android|iphone|ipad/i.test(navigator.userAgent)); }, []);
  const url = `/api/quotations/${doc.id}/invoice`;
  const msg = buildPdfMessage(doc, guessLang(null, doc.name));

  function done(how: string) {
    setSent({ how, at: "just now" }); setNow(true); setAskWa(false); celebrate(); onChanged();
    toast.success(`PDF sent ${how}`, { description: `${doc.name} · ${doc.ref}` });
  }
  async function sendEmail() {
    setBusy("email"); setErr("");
    try { await crmPost(`/api/admin/quotations/${doc.id}/send`, { template: "quotation" }); done("by email"); }
    catch (e) { setErr(`Email not sent: ${errText(e)}`); } finally { setBusy(null); }
  }
  async function sendWa() {
    setErr(""); setAskWa(true);
    if (phone) {
      // Phones can hand the PDF itself to WhatsApp Business through the share sheet.
      try {
        setBusy("wa");
        const blob = await (await fetch(url)).blob();
        const file = new File([blob], `quotation-${doc.ref}.pdf`, { type: "application/pdf" });
        if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: msg }); return; }
      } catch (e) { if ((e as Error).name === "AbortError") return; } finally { setBusy(null); }
    } else {
      const a = document.createElement("a"); a.href = url; a.download = `quotation-${doc.ref}.pdf`; a.click();
    }
    if (doc.phone) openWaBusiness(doc.phone, msg);
  }
  async function markWa() {
    setBusy("wa");
    try { await crmPost(`/api/admin/quotations/${doc.id}/whatsapp-sent`, { template: "quotation" }); done("on WhatsApp"); }
    catch (e) { setErr(errText(e)); } finally { setBusy(null); }
  }
  async function confirmBooking() {
    setBusy("confirm");
    try { await crmPost(`/api/admin/desk/${doc.id}`, { action: "confirm" }); setConfirmed(true); celebrate(); onChanged(); toast.success(`${doc.name}: booking confirmed`); }
    catch (e) { setErr(errText(e)); } finally { setBusy(null); }
  }

  return (
    <CrmWindow wide title={`${doc.justCreated ? "PDF ready: " : "Quotation "}${doc.ref}`} icon={<FileText className="h-5 w-5" />} sub={`${doc.name}${doc.route ? ` · ${doc.route}` : ""}${doc.price != null ? ` · ${doc.currency} ${doc.price.toLocaleString("en-US")}` : ""}`} onClose={onClose}>
      <FlowSteps done={doc.completed ? (doc.receipt_sent_at ? 4 : 3) : confirmed ? 3 : sent ? 2 : 1} />
      {now ? (
        <div className="mb-4 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4" role="status">
          <span className="crm-send flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white"><Send className="h-6 w-6" /></span>
          <div><p className="font-bold text-emerald-900">PDF sent {sent?.how}</p><p className="text-sm text-emerald-800">{sent?.how === "by email" ? `To ${email}. A copy went to your office inbox.` : "Saved in the CRM."}</p></div>
        </div>
      ) : sent ? (
        <p className="mb-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800"><CheckCircle2 className="h-4 w-4" /> Already sent {sent.how} · {sent.at}</p>
      ) : (
        <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">Not sent yet. Read the PDF, then press Send.</p>
      )}

      {doc.price == null ? <p className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">This booking has no price, so there is no PDF yet. <a className="font-bold underline" href={`/admin/quotations/${doc.id}`}>Set the price</a></p>
        : phone ? <a className={`${soft} w-full`} href={`${url}?inline=1`} target="_blank" rel="noreferrer"><FileText className="h-4 w-4" /> Open the PDF to read it</a>
        : <iframe src={`${url}?inline=1#toolbar=0&view=FitH`} title={`Quotation ${doc.ref}`} className="h-[52dvh] w-full rounded-xl border border-slate-200 bg-slate-100" />}

      {err && <p className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700" role="alert">{err}</p>}
      {doc.price != null && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {email ? (
            <button type="button" className={now ? soft : primary} disabled={busy !== null} onClick={sendEmail}>{busy === "email" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />} {sent ? "Send again" : "Send PDF"} to {email}</button>
          ) : <AddEmail id={doc.id} onSaved={(e) => { setEmail(e); onChanged(); }} why="No email saved. Add it to send the PDF by email:" />}
          {doc.phone && <button type="button" className={green} disabled={busy !== null} onClick={sendWa}>{phone ? <Share2 className="h-4 w-4" /> : <WaBizIcon />} Send on WhatsApp Business</button>}
          <a className={soft} href={url}><Download className="h-4 w-4" /> Download</a>
          <a className={soft} href={`/admin/quotations/${doc.id}`}><ExternalLink className="h-4 w-4" /> Edit details</a>
        </div>
      )}
      {askWa && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          <span className="flex-1 basis-60">{phone ? "Did the PDF go to the customer?" : "The PDF is in your Downloads. Attach it in the chat. Did you send it?"}</span>
          <button type="button" className={primary} disabled={busy !== null} onClick={markWa}>Yes, sent</button>
          <button type="button" className={soft} onClick={() => setAskWa(false)}>Not yet</button>
        </div>
      )}
      {sent && !doc.completed && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
          {confirmed ? <span className="flex items-center gap-2 font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> Booking confirmed. After the ride, Today asks you for the receipt.</span> : <><span>Did the customer say yes?</span><button type="button" className={soft} disabled={busy !== null} onClick={confirmBooking}>{busy === "confirm" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4 text-emerald-600" />} Booking confirmed</button></>}
        </div>
      )}
    </CrmWindow>
  );
}

// ── Ride done → payment → receipt email + Trustpilot ─────────────────────────────────────────
const REVIEW_URL = process.env.NEXT_PUBLIC_TRUSTPILOT_URL || "https://www.trustpilot.com/evaluate/taxisaudiarabia.com";
type Done = { receipt: "sent" | "no_email" | "failed" | "skipped"; error?: string; recipient?: string; invited?: boolean };

function ReceiptWindow({ doc, onClose, onChanged, celebrate }: { doc: CrmDoc; onClose: () => void; onChanged: () => void; celebrate: () => void }) {
  const [email, setEmail] = useState(doc.email ?? "");
  const [amount, setAmount] = useState(String((doc.completed ? doc.paid || doc.price : doc.price || doc.paid) || ""));
  const [method, setMethod] = useState("Cash");
  const [drivers, setDrivers] = useState<CrmDriver[]>([]);
  const [driver, setDriver] = useState("");
  const [cost, setCost] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [done, setDone] = useState<Done | null>(null);
  const [completed, setCompleted] = useState(!!doc.completed);

  useEffect(() => { if (!doc.completed) fetch("/api/admin/queue?drivers=1").then((r) => r.json()).then((j) => setDrivers(j.drivers ?? [])).catch(() => {}); }, [doc.completed]);

  async function go() {
    setBusy(true); setErr(""); setNote("");
    try {
      const r = (await crmPost(`/api/admin/desk/${doc.id}`, completed ? { action: "receipt", amount: Number(amount), method } : { action: "complete", amount: Number(amount), method, sendReceipt: true })) as Done;
      if (!completed && (driver || cost !== "")) {
        try { await crmPost(`/api/admin/quotations/${doc.id}/finance`, { ...(driver ? { partner_id: driver } : {}), ...(cost !== "" ? { driver_cost: Number(cost) } : {}) }, "PATCH"); }
        catch (e) { setNote(`Driver or cost was not saved: ${errText(e)}. Add it on the booking page.`); }
      }
      setCompleted(true); setDone(r); onChanged();
      if (r.receipt === "sent") { celebrate(); toast.success("Receipt sent", { description: `${doc.name} · ${r.recipient}` }); }
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  }
  async function gaveOnWhatsApp() {
    setBusy(true);
    try { await crmPost(`/api/admin/quotations/${doc.id}/whatsapp-sent`, { template: "receipt" }); onChanged(); toast.success("Saved: receipt given on WhatsApp"); onClose(); }
    catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  }
  const review = (invited: boolean) => buildReviewMessage({ name: doc.name, ref: doc.ref, invited, reviewUrl: REVIEW_URL }, guessLang(null, doc.name));
  const profit = cost !== "" && amount ? Number(amount) - Number(cost) : null;
  const sent = done?.receipt === "sent";
  const invited = done?.invited || !!doc.invited; // Trustpilot already has this trip

  return (
    <CrmWindow title={sent ? "All done" : doc.receipt_sent_at ? "Receipt and review" : completed ? "Send the receipt" : "Ride finished?"} icon={<Receipt className="h-5 w-5" />} sub={`${doc.name} · ${doc.ref}${doc.route ? ` · ${doc.route}` : ""}`} onClose={onClose}>
      <FlowSteps done={sent || doc.receipt_sent_at ? 4 : 3} />
      {sent ? (
        <div className="space-y-3" role="status">
          {[["Ride completed and payment saved", true], [`Receipt emailed to ${done.recipient}`, true], [done.invited ? "Trustpilot was told: it will email the customer an invitation" : "Trustpilot was not told this time (already invited, part payment, or not set up)", !!done.invited]].map(([t, ok], i) => (
            <p key={String(t)} className="crm-rise flex items-start gap-2 text-sm text-slate-800" style={{ ["--i" as string]: i * 3 }}><CheckCircle2 className={`mt-0.5 h-5 w-5 shrink-0 ${ok ? "text-emerald-600" : "text-slate-300"}`} /> {t}</p>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {doc.receipt_sent_at && <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800"><CheckCircle2 className="h-4 w-4" /> Receipt already sent · {stamp(doc.receipt_sent_at)}</p>}
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-semibold text-slate-600">Customer paid in total ({doc.currency})<input className={field} type="number" inputMode="decimal" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
            <label className="text-xs font-semibold text-slate-600">How<select className={field} value={method} onChange={(e) => setMethod(e.target.value)}>{["Cash", "Bank transfer", "Card", "Other"].map((m) => <option key={m}>{m}</option>)}</select></label>
          </div>
          {!completed && (
            <details className="rounded-xl border border-slate-200 p-3 text-sm text-slate-700">
              <summary className="cursor-pointer font-semibold">Driver and driver cost (can be added later)</summary>
              <div className="mt-2 grid grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-slate-600">Driver<select className={field} value={driver} onChange={(e) => setDriver(e.target.value)}><option value="">Not now</option>{drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
                <label className="text-xs font-semibold text-slate-600">Paid to driver<input className={field} type="number" min={0} value={cost} onChange={(e) => setCost(e.target.value)} /></label>
              </div>
              {profit != null && <p className={`mt-2 font-bold ${profit < 0 ? "text-rose-600" : "text-emerald-700"}`}>Profit: {doc.currency} {profit.toLocaleString("en-US")}</p>}
            </details>
          )}
          {!email && <AddEmail id={doc.id} onSaved={(e) => { setEmail(e); onChanged(); }} why="No email saved. Add it, or the receipt cannot be emailed:" />}
          {done?.receipt === "failed" && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700" role="alert">The ride is saved, but the email failed: {done.error}. Press the button to try again.</p>}
          {done?.receipt === "no_email" && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Ride completed and payment saved. No receipt went out because there is no email.</p>}
          {err && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700" role="alert">{err}</p>}
          {!(done?.receipt === "no_email" && !email) && (
            <button type="button" className={`${primary} w-full`} disabled={busy || !(Number(amount) > 0)} onClick={go}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {doc.receipt_sent_at ? "Send receipt again" : completed ? "Send receipt" : email ? "Ride completed, send receipt" : "Ride completed (no receipt)"}
            </button>
          )}
          {email && <p className="text-xs text-slate-500">Goes to <b>{email}</b> with the PDF. {invited ? "Trustpilot was already told about this trip." : "Trustpilot gets a copy, so it can send the customer its review invitation."}</p>}
        </div>
      )}
      {note && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{note}</p>}

      {completed && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <p className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-900"><Star className="h-4 w-4 fill-emerald-500 text-emerald-500" /> Ask for a Trustpilot review</p>
          <div className="flex flex-wrap gap-2">
            {doc.phone && <WaBiz phone={doc.phone} text={review(invited)} className={green}>Review message</WaBiz>}
            <button type="button" className={soft} onClick={async () => { await navigator.clipboard.writeText(REVIEW_URL); toast.success("Trustpilot link copied"); }}><Copy className="h-4 w-4" /> Copy Trustpilot link</button>
            <a className={soft} href={REVIEW_URL} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /> Open page</a>
            {!sent && !doc.receipt_sent_at && <button type="button" className={soft} disabled={busy} onClick={gaveOnWhatsApp}>Receipt already given on WhatsApp</button>}
          </div>
          {invited && <p className="mt-2 text-xs text-slate-500">The message points to Trustpilot&apos;s own email, because reviews written from it are marked &quot;Verified&quot;.</p>}
        </div>
      )}
    </CrmWindow>
  );
}
