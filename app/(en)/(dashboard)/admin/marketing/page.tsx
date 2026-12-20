import { Metadata } from "next";
import Link from "next/link";
import { Download, Megaphone, Users, Mail, UserCheck, BellOff } from "lucide-react";
import { listMarketing } from "@/lib/ops/upcoming";
import OptOutButton from "./OptOutButton";

export const metadata: Metadata = { title: "Marketing List | Admin Dashboard" };
export const dynamic = "force-dynamic";

const PAGE = 50;

export default async function MarketingPage({ searchParams }: { searchParams: Promise<{ q?: string; type?: string; has?: string; page?: string; optedout?: string }> }) {
  const sp = await searchParams;
  const type = sp.type === "customer" || sp.type === "lead" ? sp.type : "";
  const has = sp.has === "email" || sp.has === "phone" ? sp.has : "";
  const page = Math.max(parseInt(sp.page ?? "1", 10) || 1, 1);
  const showOpted = sp.optedout === "1";
  const { rows, total, stats, optoutReady } = await listMarketing({ q: sp.q, type, has, page, pageSize: PAGE, includeOptedOut: showOpted });
  const pages = Math.max(Math.ceil(total / PAGE), 1);
  const href = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: sp.q, type, has, optedout: showOpted ? "1" : undefined, ...o })) if (v) p.set(k, v);
    const s = p.toString();
    return `/admin/marketing${s ? `?${s}` : ""}`;
  };
  const exportHref = `/api/admin/marketing/export?${new URLSearchParams(Object.entries({ q: sp.q ?? "", type, has }).filter(([, v]) => v)).toString()}`;
  const chip = (active: boolean) => `rounded-xl px-3 py-1.5 text-sm font-semibold ${active ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-600 hover:text-slate-900"}`;

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-700 p-5 text-white shadow-sm sm:p-6">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-yellow-300"><Megaphone className="h-4 w-4" /> Marketing list</p>
        <h1 className="mt-1 text-2xl font-bold">Past enquiries &amp; customers — saved for future campaigns</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-200">Everyone whose travel date has passed (and old enquiries with no date), plus past bookings. One row per person — duplicates by phone/email are merged. Built live from your existing data; nothing is moved or deleted.</p>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { n: stats.all, t: "Contacts", i: Users },
            { n: stats.customers, t: "Past customers", i: UserCheck },
            { n: stats.withEmail, t: "With email", i: Mail },
            { n: stats.optedOut, t: "Do not contact", i: BellOff },
          ].map((k) => (
            <div key={k.t} className="rounded-xl bg-white/10 px-4 py-3">
              <k.i className="h-4 w-4 text-yellow-300" />
              <div className="mt-1 text-2xl font-bold">{k.n}</div>
              <div className="text-xs font-semibold text-slate-200">{k.t}</div>
            </div>
          ))}
        </div>
      </div>

      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
        Before a bulk campaign: only message people who would expect to hear from you, always add an easy “reply STOP” line, and mark anyone who asks as <b>Do not contact</b> — they are then left out of every export.
        {!optoutReady && <> <b>Note:</b> the “Do not contact” button needs database migration <code>0039_marketing_optout.sql</code> to be applied first.</>}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <Link href={href({ type: undefined, page: undefined })} className={chip(!type)}>Everyone</Link>
        <Link href={href({ type: "customer", page: undefined })} className={chip(type === "customer")}>Past customers</Link>
        <Link href={href({ type: "lead", page: undefined })} className={chip(type === "lead")}>Enquired, not booked</Link>
        <span className="mx-1 h-6 w-px bg-slate-200" />
        <Link href={href({ has: has === "email" ? undefined : "email", page: undefined })} className={chip(has === "email")}>Has email</Link>
        <Link href={href({ has: has === "phone" ? undefined : "phone", page: undefined })} className={chip(has === "phone")}>Has phone</Link>
        <Link href={href({ optedout: showOpted ? undefined : "1", page: undefined })} className={chip(showOpted)}>Show do-not-contact</Link>
        <form action="/admin/marketing" className="ml-auto flex gap-2">
          {type && <input type="hidden" name="type" value={type} />}
          {has && <input type="hidden" name="has" value={has} />}
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Search name, phone, route…" className="h-10 w-56 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-500" />
        </form>
        <a href={exportHref} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"><Download className="h-4 w-4" /> Export CSV ({total})</a>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Phone / email</th><th className="px-4 py-3">Last trip</th><th className="px-4 py-3">Enquiries</th><th className="px-4 py-3">Type</th><th className="px-4 py-3" /></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.contact_key} className={r.opted_out ? "bg-slate-50 text-slate-400" : "hover:bg-slate-50/60"}>
                <td className="px-4 py-3"><div className="font-semibold text-slate-900">{r.name || "No name"}</div><div className="text-xs text-slate-500">since {r.first_seen}{r.language ? ` · ${r.language}` : ""}</div></td>
                <td className="px-4 py-3"><div className="font-mono text-xs">{r.phone ?? "—"}</div><div className="text-xs text-slate-500">{r.email ?? ""}</div></td>
                <td className="px-4 py-3"><div>{r.last_trip ?? "no date"}</div><div className="max-w-xs truncate text-xs text-slate-500">{r.last_route ?? ""}</div></td>
                <td className="px-4 py-3 tabular-nums">{r.enquiries}</td>
                <td className="px-4 py-3">{r.is_customer ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">Customer</span> : <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">Enquiry</span>}</td>
                <td className="px-4 py-3 text-right"><OptOutButton contactKey={r.contact_key} optedOut={r.opted_out} disabled={!optoutReady} /></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No contacts match.</td></tr>}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>Page {page} of {pages} · {total} contacts</span>
          <div className="flex gap-2">
            {page > 1 && <Link href={href({ page: String(page - 1) })} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold">Previous</Link>}
            {page < pages && <Link href={href({ page: String(page + 1) })} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold">Next</Link>}
          </div>
        </div>
      )}
    </div>
  );
}
