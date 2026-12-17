"use client";

import { useState } from "react";
import { ChevronDown, Copy, RotateCcw } from "lucide-react";
import { DEFAULT_QUOTE_TERMS, linesToList, listToLines, type QuoteTemplate } from "@/lib/ops/quote-template";

// Edits the parts of a quotation PDF that stay the same from quote to quote (payment, included, not included, terms).
// To reset it from outside (e.g. "copy from last quote"), the parent changes the `key` prop.

const field = "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";
const lbl = "text-xs font-medium text-slate-500";

export type TemplateSource = { ref: string; template: Partial<QuoteTemplate> } | null;

export function QuoteTemplateEditor({
  initial, onChange, source, onCopyLast, onClear, hidePayment, defaultOpen,
}: {
  initial: Partial<QuoteTemplate>;
  onChange: (t: Partial<QuoteTemplate>) => void;
  /** Where the current template came from, shown in the summary line. */
  source?: string | null;
  onCopyLast?: () => void;
  onClear?: () => void;
  hidePayment?: boolean;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  const [txt, setTxt] = useState({
    paymentMethod: initial.paymentMethod ?? "",
    included: listToLines(initial.included),
    excluded: listToLines(initial.excluded),
    customTerms: listToLines(initial.customTerms),
    itinerary: listToLines(initial.itinerary),
  });
  const set = (k: keyof typeof txt, v: string) => {
    const next = { ...txt, [k]: v };
    setTxt(next);
    onChange({
      ...initial,
      paymentMethod: next.paymentMethod,
      included: linesToList(next.included),
      excluded: linesToList(next.excluded),
      customTerms: linesToList(next.customTerms),
      itinerary: linesToList(next.itinerary),
    });
  };

  const terms = linesToList(txt.customTerms);
  const parts = [
    !hidePayment && (txt.paymentMethod ? `Payment: ${txt.paymentMethod}` : "Payment: cash to driver"),
    linesToList(txt.included).length ? `${linesToList(txt.included).length} included` : null,
    linesToList(txt.excluded).length ? `${linesToList(txt.excluded).length} not included` : null,
    terms.length ? `${terms.length} custom terms` : "standard terms",
  ].filter(Boolean);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left">
        <span>
          <span className="block text-sm font-semibold text-slate-900">Quotation template{source ? <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">{source}</span> : null}</span>
          <span className="block text-xs text-slate-500">{parts.join(" · ")}</span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-slate-200 p-4">
          <p className="text-xs text-slate-500">One item per line. These lines print on the quotation PDF. Leave Terms empty to use the standard terms.</p>
          {!hidePayment && (
            <label className="block"><span className={lbl}>Payment</span>
              <select className={field} value={txt.paymentMethod} onChange={(e) => set("paymentMethod", e.target.value)}>
                <option value="">Cash on pickup to driver</option>
                <option value="Bank transfer">Bank transfer (bank details print on the PDF)</option>
              </select>
            </label>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block"><span className={lbl}>Included</span>
              <textarea rows={3} className={field} value={txt.included} onChange={(e) => set("included", e.target.value)} placeholder={"Fuel and driver\nMeet & greet"} />
            </label>
            <label className="block"><span className={lbl}>Not included</span>
              <textarea rows={3} className={field} value={txt.excluded} onChange={(e) => set("excluded", e.target.value)} placeholder={"Border insurance\nParking fees"} />
            </label>
          </div>
          <label className="block"><span className={lbl}>Terms (empty = standard terms)</span>
            <textarea rows={4} className={field} value={txt.customTerms} onChange={(e) => set("customTerms", e.target.value)} placeholder={DEFAULT_QUOTE_TERMS.join("\n")} />
          </label>
          <label className="block"><span className={lbl}>Itinerary stops (optional, for tours)</span>
            <textarea rows={2} className={field} value={txt.itinerary} onChange={(e) => set("itinerary", e.target.value)} placeholder={"Makkah hotel\nMiqat\nMadinah hotel"} />
          </label>
          {(onCopyLast || onClear) && (
            <div className="flex flex-wrap gap-2">
              {onCopyLast && <button type="button" onClick={onCopyLast} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"><Copy className="h-3.5 w-3.5" /> Copy from last quotation</button>}
              {onClear && <button type="button" onClick={onClear} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"><RotateCcw className="h-3.5 w-3.5" /> Use standard template</button>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
