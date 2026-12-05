"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import type { WaClick, WaOutcome, WaPageRow } from "@/lib/ops/wa-attribution";

const OUTCOMES: { v: WaOutcome; label: string; tone: string }[] = [
  { v: "chatted", label: "Chatted", tone: "text-blue-400 border-blue-500/30" },
  { v: "quoted", label: "Quoted", tone: "text-orange-400 border-orange-500/30" },
  { v: "won", label: "Won", tone: "text-green-500 border-green-500/30" },
  { v: "lost", label: "Lost", tone: "text-red-400 border-red-500/30" },
];
const input = "rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 outline-none focus:border-emerald-500";
const pill = "rounded-lg border px-2 py-1 text-[11px] font-bold";

export default function WaLeadsClient({ clicks, report, days, q }: { clicks: WaClick[]; report: WaPageRow[]; days: number; q: string }) {
  const router = useRouter();
  const [search, setSearch] = useState(q);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [quoteRefs, setQuoteRefs] = useState<Record<string, string>>({});

  const go = (next: { q?: string; days?: number }) => {
    const p = new URLSearchParams();
    const nq = next.q ?? search;
    if (nq.trim()) p.set("q", nq.trim());
    p.set("days", String(next.days ?? days));
    router.push(`/admin/wa-leads?${p.toString()}`);
  };

  async function mark(c: WaClick, outcome: WaOutcome | null) {
    setBusy(c.ref); setErr("");
    try {
      const res = await fetch(`/api/admin/wa-clicks/${encodeURIComponent(c.ref)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outcome, quote_ref: quoteRefs[c.ref] ?? c.quote_ref ?? "", outcome_note: c.outcome_note ?? "" }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "Failed");
      router.refresh();
    } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(null); }
  }

  const totals = report.reduce((t, r) => ({ clicks: t.clicks + r.clicks, chatted: t.chatted + r.chatted, won: t.won + r.won }), { clicks: 0, chatted: 0, won: 0 });

  return (
    <div className="space-y-6">
      <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); go({}); }}>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 text-slate-500" />
          <input className={`${input} w-64 pl-7`} placeholder="Ref (W-7K3QX), page or quote ref" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <button className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">Search</button>
        {[7, 30, 90, 365].map((d) => (
          <button key={d} type="button" onClick={() => go({ days: d })} className={`${pill} ${d === days ? "border-emerald-500 text-emerald-700" : "border-slate-200 text-slate-600"}`}>
            {d === 365 ? "1 year" : `${d} days`}
          </button>
        ))}
      </form>
      {err && <p className="text-xs text-red-400">{err}</p>}

      <section>
        <h2 className="mb-2 text-sm font-bold text-slate-900">
          Landing pages · last {days} days <span className="font-normal text-slate-500">({totals.clicks} WhatsApp clicks · {totals.chatted} marked · {totals.won} won)</span>
        </h2>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr><th className="p-2">Landing page</th><th className="p-2 text-right">Clicks</th><th className="p-2 text-right">Chatted</th><th className="p-2 text-right">Quoted</th><th className="p-2 text-right">Won</th><th className="p-2 text-right">Lost</th></tr>
            </thead>
            <tbody>
              {report.length === 0 && <tr><td colSpan={6} className="p-3 text-slate-500">No WhatsApp clicks recorded yet.</td></tr>}
              {report.map((r) => (
                <tr key={r.landing_path} className="border-t border-slate-200 text-slate-600">
                  <td className="p-2 font-mono text-slate-900">{r.landing_path}</td>
                  <td className="p-2 text-right">{r.clicks}</td><td className="p-2 text-right">{r.chatted}</td><td className="p-2 text-right">{r.quoted}</td>
                  <td className="p-2 text-right font-bold text-green-500">{r.won || ""}</td><td className="p-2 text-right text-red-400">{r.lost || ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-bold text-slate-900">{q ? `Results for "${q}"` : "Recent clicks"}</h2>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr><th className="p-2">Ref</th><th className="p-2">When (KSA)</th><th className="p-2">Clicked on</th><th className="p-2">Landed on / from</th><th className="p-2">Quote ref</th><th className="p-2">Outcome</th></tr>
            </thead>
            <tbody>
              {clicks.length === 0 && <tr><td colSpan={6} className="p-3 text-slate-500">Nothing found.</td></tr>}
              {clicks.map((c) => (
                <tr key={c.ref} className="border-t border-slate-200 align-top text-slate-600">
                  <td className="p-2 font-mono font-bold text-slate-900">{c.ref}</td>
                  <td className="whitespace-nowrap p-2">{new Date(c.created_at).toLocaleString("en-GB", { timeZone: "Asia/Riyadh", dateStyle: "short", timeStyle: "short" })}</td>
                  <td className="p-2"><span className="font-mono">{c.path}</span>{c.cta && <div className="text-slate-500">“{c.cta}”</div>}</td>
                  <td className="p-2">
                    <span className="font-mono">{c.landing_path}</span>
                    <div className="text-slate-500">{[c.referrer_host ?? "direct / unknown", c.utm_source && `utm: ${c.utm_source}${c.utm_campaign ? ` / ${c.utm_campaign}` : ""}`, c.locale].filter(Boolean).join(" · ")}</div>
                  </td>
                  <td className="p-2">
                    <input className={`${input} w-28`} placeholder="e.g. TSA-0120" value={quoteRefs[c.ref] ?? c.quote_ref ?? ""} onChange={(e) => setQuoteRefs((s) => ({ ...s, [c.ref]: e.target.value }))} />
                  </td>
                  <td className="p-2">
                    <div className="flex flex-wrap gap-1">
                      {OUTCOMES.map((o) => (
                        <button key={o.v} disabled={busy === c.ref} onClick={() => mark(c, c.outcome === o.v ? null : o.v)}
                          className={`${pill} ${c.outcome === o.v ? o.tone + " bg-slate-100" : "border-slate-200 text-slate-500 hover:text-slate-900"}`}>
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">Click an outcome again to clear it. Type a quote ref first, then click an outcome to save both.</p>
      </section>
    </div>
  );
}
