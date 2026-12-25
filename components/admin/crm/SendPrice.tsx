"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Check, CheckCircle2, Copy, FileText, Loader2, Mail, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import {
  VEHICLE_CHOICES, buildAskInfoMessage, buildNudgeMessage, buildQuoteMessage, guessLang, priceLines, swapPriceLines, vehicleKey, type MsgLang, type MsgLead, type PriceOption,
} from "@/lib/ops/upcoming-message";
import { openWaBusiness } from "@/lib/wa-business";
import { WaBizIcon } from "@/components/admin/crm/WaBiz";
import { crmPost, errText, field, green, soft, useCrm } from "@/components/admin/crm/CrmActions";

export type SendLead = MsgLead & {
  id: string; kind: "lead" | "booking"; booking_id: string | null; customer_phone: string | null; customer_email: string | null; language: string | null; vehicle: string | null;
  /** null = no price given yet; "" = given, amount not known */
  price_line: string | null;
};
export type SendKind = "price" | "follow" | "ask";
const TITLE: Record<SendKind, string> = { price: "Price", follow: "Follow up", ask: "Ask for details" };
type Opt = { key: string; label: string; price: string };
type Suggestion = { label: string; price: number; note: string };
const PB_LABEL: Record<string, string> = { Sedan: "Sedan", "GMC/SUV": "SUV", Staria: "Van" };
const chip = (on: boolean) => `min-h-11 rounded-xl px-3.5 text-sm font-semibold transition ${on ? "bg-emerald-600 text-white" : "border border-slate-200 bg-white text-slate-700 hover:border-emerald-400"}`;

/**
 * The one place a customer message is prepared: pick the car, type the price, press the green button. The trip details are
 * already in the text. Used on /admin/send/[id] (opened from the alert email) and in the window on the Leads page.
 */
export function SendPrice({ lead, start, onSaved, next }: { lead: SendLead; start: SendKind; onSaved?: (kind: SendKind) => void; next?: { href?: string; onGo?: () => void; name: string } | null }) {
  const { celebrate, refresh } = useCrm();
  const canPrice = lead.kind === "lead";
  const [kind, setKind] = useState<SendKind>(start);
  const [lang, setLang] = useState<MsgLang>(guessLang(lead.language, lead.customer_name));
  const [currency, setCurrency] = useState("SAR");
  const asked = vehicleKey(lead.vehicle);
  const [opts, setOpts] = useState<Opt[]>([{ key: asked ?? "sedan", label: "", price: "" }]);
  const [note, setNote] = useState("");
  const [text, setText] = useState<string | null>(null); // her own wording; null = the ready message
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ kind: SendKind; line: string } | null>(null);
  const [sugg, setSugg] = useState<Suggestion[]>([]);

  const toOptions = (list: Opt[], l: MsgLang): PriceOption[] =>
    list.map((o) => ({ label: o.key === "custom" ? o.label.trim() : VEHICLE_CHOICES.find((v) => v.key === o.key)?.[l] ?? o.key, price: Number(o.price) })).filter((o) => o.label && o.price > 0);
  const options = toOptions(opts, lang);
  const ready = kind === "price" ? buildQuoteMessage(lead, options, currency, lang, note)
    : kind === "follow" ? buildNudgeMessage(lead, lead.price_line ? `${lang === "ar" ? "السعر" : "Price"}: ${lead.price_line}` : null, lang)
    : buildAskInfoMessage(lead, lang);
  const msg = text ?? ready;
  const priceMissing = kind === "price" && options.some((o) => !msg.includes(o.price.toLocaleString("en-US", { maximumFractionDigits: 2 })) && !msg.includes(String(o.price)));
  const blocked = kind === "price" ? !options.length : false;

  /** Changing car or price keeps her own wording: only the price lines inside the text are swapped. */
  function change(list: Opt[], cur = currency) {
    if (text !== null) setText(swapPriceLines(text, priceLines(options, currency, lang), priceLines(toOptions(list, lang), cur, lang)));
    setOpts(list); setCurrency(cur); setErr("");
  }
  const setOpt = (i: number, patch: Partial<Opt>) => change(opts.map((o, j) => (j === i ? { ...o, ...patch } : o)));
  const reset = () => { setText(null); setEditing(false); };

  // What we normally charge on this route. A hint only, never filled in by itself.
  useEffect(() => {
    if (!canPrice || !lead.pickup || !lead.dropoff) return;
    const p = new URLSearchParams({ pickup: lead.pickup, drop: lead.dropoff });
    if (lead.trip_type) p.set("tripType", /round|return/i.test(lead.trip_type) ? "round_trip" : "one_way");
    fetch(`/api/admin/pricing/lookup?${p}`).then((r) => r.json()).then((j) => {
      const rules = [j?.result?.rule, ...(j?.result?.alternatives ?? [])].filter(Boolean) as { vehicle_category: string; final_approved_price: number | null; range_low: number | null; range_high: number | null; lowest_observed: number | null; highest_observed: number | null }[];
      const out: Suggestion[] = [];
      for (const r of rules) {
        const label = PB_LABEL[r.vehicle_category] ?? r.vehicle_category;
        const low = r.range_low ?? r.lowest_observed, high = r.range_high ?? r.highest_observed;
        const price = r.final_approved_price ?? high ?? low;
        if (price && !out.some((o) => o.label === label)) out.push({ label, price, note: r.final_approved_price ? "approved" : low && high && low !== high ? `seen ${low} to ${high}` : "seen before" });
      }
      setSugg(out);
    }).catch(() => {});
  }, [canPrice, lead.pickup, lead.dropoff, lead.trip_type]);

  function applySuggestion(s: Suggestion) {
    const key = vehicleKey(s.label) ?? "custom";
    const row = { key, label: key === "custom" ? s.label : "", price: String(s.price) };
    const i = opts.findIndex((o) => o.key === key);
    const empty = opts.findIndex((o) => !o.price);
    const at = i >= 0 ? i : empty;
    change(at >= 0 ? opts.map((o, j) => (j === at ? row : o)) : [...opts, row]);
  }

  async function save(how: "wa" | "mail" | "only") {
    setErr("");
    // Open the app inside the click (browsers block it later), then record it.
    if (how === "wa") openWaBusiness(lead.customer_phone!, msg);
    if (how === "mail") window.location.href = `mailto:${lead.customer_email}?subject=${encodeURIComponent(lang === "ar" ? "رحلتك مع تاكسي السعودية" : "Your trip with Taxi Saudi Arabia")}&body=${encodeURIComponent(msg)}`;
    setBusy(true);
    try {
      if (lead.kind === "booking") await crmPost(`/api/admin/quotations/${lead.booking_id}/whatsapp-sent`, { template: "followup" });
      else await crmPost(`/api/admin/upcoming/${lead.id}`, kind === "price" ? { action: "price_sent", options, currency, lang } : { action: kind === "follow" ? "nudged" : "info_asked" });
      setDone({ kind, line: kind === "price" ? options.map((o) => `${o.label} ${currency} ${o.price.toLocaleString("en-US")}`).join(" · ") : "" });
      if (kind === "price") celebrate();
      void refresh(); onSaved?.(kind);
    } catch (e) { setErr(`The message is ready, but the CRM did not save it: ${errText(e)}. Press "Already sent" to try again.`); } finally { setBusy(false); }
  }
  async function undo() {
    setBusy(true);
    try { await crmPost(`/api/admin/upcoming/${lead.id}`, { action: "price_undo" }); setDone(null); toast.success("Taken back. The lead needs a price again."); void refresh(); onSaved?.("price"); }
    catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  }

  if (done) {
    return (
      <div className="space-y-4" role="status">
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <span className="crm-send flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white"><CheckCircle2 className="h-6 w-6" /></span>
          <div><p className="font-bold text-emerald-900">{done.kind === "price" ? "Saved as price given" : done.kind === "follow" ? "Follow-up saved" : "Saved: details asked"}</p><p className="text-sm text-emerald-800">{done.line || "The CRM reminds you if there is no answer."}</p></div>
        </div>
        <div className="flex flex-wrap gap-2">
          {next && (next.href ? <Link href={next.href} className={`${green} bg-emerald-600`}>Next: {next.name} <ArrowRight className="h-4 w-4" /></Link>
            : <button type="button" className={`${green} bg-emerald-600`} onClick={next.onGo}>Next: {next.name} <ArrowRight className="h-4 w-4" /></button>)}
          {done.kind === "price" && <Link href={`/admin/desk?lead=${lead.id}`} className={soft}><FileText className="h-4 w-4" /> Make quotation PDF</Link>}
          {done.kind === "price" && <button type="button" className={soft} disabled={busy} onClick={undo}><X className="h-4 w-4" /> I did not send it</button>}
        </div>
        {err && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700" role="alert">{err}</p>}
      </div>
    );
  }

  const given = lead.price_line !== null;
  const kinds: SendKind[] = !canPrice ? ["follow"] : given ? ["follow", "price"] : ["price", "ask"];
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {kinds.length > 1 && <div className="inline-flex rounded-xl bg-slate-100 p-1" role="group" aria-label="Message">{kinds.map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); reset(); }} className={`min-h-9 rounded-lg px-3 text-sm font-semibold ${kind === k ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}>{k === "price" && given ? "New price" : TITLE[k]}</button>))}</div>}
          <div className="ml-auto inline-flex rounded-xl bg-slate-100 p-1" role="group" aria-label="Language">{(["en", "ar"] as const).map((l) => (
            <button key={l} type="button" aria-pressed={lang === l} onClick={() => { setLang(l); reset(); }} className={`min-h-9 rounded-lg px-3 text-sm font-semibold ${lang === l ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}>{l === "en" ? "English" : "العربية"}</button>))}</div>
        </div>

        {kind === "price" && opts.map((o, i) => (
          <div key={i} className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Car">
              {VEHICLE_CHOICES.map((v) => <button key={v.key} type="button" aria-pressed={o.key === v.key} className={chip(o.key === v.key)} onClick={() => setOpt(i, { key: v.key })}>{v.en}{v.key === asked ? " (asked)" : ""}</button>)}
              <button type="button" aria-pressed={o.key === "custom"} className={chip(o.key === "custom")} onClick={() => setOpt(i, { key: "custom" })}>Other</button>
            </div>
            {o.key === "custom" && <input aria-label="Car name" className={field} placeholder="Write the car name" value={o.label} onChange={(e) => setOpt(i, { label: e.target.value })} />}
            <div className="flex items-end gap-2">
              <label className="flex-1 text-sm font-semibold text-slate-700">Price ({currency})
                <input className="mt-1 h-14 w-full rounded-xl border border-slate-300 bg-white px-4 text-2xl font-bold text-slate-900 outline-none" inputMode="decimal" autoComplete="off" autoFocus={i === 0} value={o.price} onChange={(e) => setOpt(i, { price: e.target.value.replace(/[^0-9.]/g, "") })} />
              </label>
              {opts.length > 1 && <button type="button" aria-label="Remove this car" className={`${soft} h-14`} onClick={() => change(opts.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>}
            </div>
          </div>
        ))}

        {kind === "price" && sugg.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-sm text-slate-600"><BookOpen className="h-4 w-4 text-amber-600" /> Your old prices:
            {sugg.map((s) => <button key={s.label} type="button" onClick={() => applySuggestion(s)} className="min-h-9 rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-sm font-semibold text-amber-900 hover:border-amber-400">{s.label} {s.price.toLocaleString("en-US")} <span className="font-normal">{s.note}</span></button>)}
          </div>
        )}

        {kind === "price" && (
          <details className="rounded-xl border border-slate-200 p-3 text-sm">
            <summary className="cursor-pointer font-semibold text-slate-700">Second car, currency or an extra line</summary>
            <div className="mt-3 space-y-3">
              <div className="flex flex-wrap gap-2">
                <button type="button" className={soft} onClick={() => change([...opts, { key: VEHICLE_CHOICES.find((v) => !opts.some((o) => o.key === v.key))?.key ?? "custom", label: "", price: "" }])}><Plus className="h-4 w-4" /> Add another car</button>
                <select aria-label="Currency" className={`${field} mt-0 w-28`} value={currency} onChange={(e) => change(opts, e.target.value)}>{["SAR", "QAR", "AED", "KWD", "BHD", "OMR", "USD"].map((c) => <option key={c}>{c}</option>)}</select>
              </div>
              {text === null && <label className="block text-xs font-semibold text-slate-600">Extra line in the message<input dir="auto" className={field} value={note} onChange={(e) => setNote(e.target.value)} /></label>}
            </div>
          </details>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex-1 rounded-2xl bg-[#ECE5DD] p-3">
          {editing
            ? <textarea aria-label="Message" dir={lang === "ar" ? "rtl" : "ltr"} rows={14} className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-900 outline-none" value={msg} onChange={(e) => setText(e.target.value)} />
            : <div dir={lang === "ar" ? "rtl" : "ltr"} className="whitespace-pre-wrap rounded-xl bg-[#DCF8C6] p-3 text-sm leading-relaxed text-slate-900 shadow-sm">{msg}</div>}
          <div className="mt-2 flex flex-wrap gap-3 px-1 text-sm font-semibold text-slate-700">
            {!editing ? <button type="button" className="inline-flex min-h-9 items-center gap-1" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" /> Change the text</button>
              : <button type="button" className="inline-flex min-h-9 items-center gap-1" onClick={() => setEditing(false)}><Check className="h-3.5 w-3.5" /> Done</button>}
            {text !== null && <button type="button" className="min-h-9" onClick={reset}>Use the ready message</button>}
            <button type="button" className="inline-flex min-h-9 items-center gap-1" onClick={() => void navigator.clipboard.writeText(msg).then(() => toast.success("Message copied"), () => toast.error("Could not copy"))}><Copy className="h-3.5 w-3.5" /> Copy</button>
          </div>
        </div>
        {priceMissing && <p className="rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-900" role="alert">Your price is not in the message. Add it to the text, or press &quot;Use the ready message&quot;.</p>}
        {err && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700" role="alert">{err}</p>}
        {lead.customer_phone
          ? <button type="button" className={`${green} min-h-14 text-base`} disabled={busy || blocked || priceMissing} onClick={() => save("wa")}>{busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <WaBizIcon className="h-5 w-5" />} {blocked ? "Type the price first" : "Send on WhatsApp Business"}</button>
          : lead.customer_email
            ? <button type="button" className={`${green} min-h-14 bg-sky-600 text-base`} disabled={busy || blocked || priceMissing} onClick={() => save("mail")}><Mail className="h-5 w-5" /> {blocked ? "Type the price first" : "Send by email"}</button>
            : <p className="rounded-lg bg-rose-50 p-3 text-sm font-semibold text-rose-700">No phone number or email on this lead.</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-600">The chat opens with this text. You press send there.</p>
          <button type="button" className="min-h-9 text-sm font-semibold text-slate-700 underline disabled:opacity-40" disabled={busy || blocked} onClick={() => save("only")}>Already sent, just save</button>
        </div>
      </div>
    </div>
  );
}
