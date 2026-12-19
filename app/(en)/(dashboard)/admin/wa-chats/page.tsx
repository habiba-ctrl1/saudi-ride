import { Metadata } from "next";
import Link from "next/link";
import { listThreads } from "@/lib/ops/wa-inbox";

export const metadata: Metadata = { title: "WhatsApp Chats | Admin Dashboard" };
export const dynamic = "force-dynamic";

const ksa = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Riyadh", dateStyle: "short", timeStyle: "short" });

export default async function WaChatsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").slice(0, 60);
  const threads = await listThreads(q);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900">WhatsApp Chats</h1>
        <p className="text-xs text-slate-500">
          Copies of the chats on the business WhatsApp number, received from the WhatsApp Cloud API. You keep replying in the WhatsApp Business app as
          usual; your replies appear here too. Nothing is ever sent from this page.
        </p>
      </div>
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Name, phone, ref or any word in the chat"
          className="w-80 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 outline-none focus:border-emerald-500" />
        <button className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">Search</button>
      </form>
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr><th className="p-2">Customer</th><th className="p-2">Last message</th><th className="p-2">When (KSA)</th><th className="p-2">Website ref</th><th className="p-2 text-right">Msgs</th></tr>
          </thead>
          <tbody>
            {threads.length === 0 && (
              <tr><td colSpan={5} className="p-3 text-slate-500">{q ? "Nothing found." : "No chats yet — they appear once the WhatsApp Cloud API connection is live."}</td></tr>
            )}
            {threads.map((t) => (
              <tr key={t.customer_phone} className="border-t border-slate-200 align-top text-slate-600 hover:bg-slate-50">
                <td className="p-2">
                  <Link href={`/admin/wa-chats/${t.customer_phone}`} className="font-bold text-slate-900 hover:text-emerald-700">{t.customer_name || `+${t.customer_phone}`}</Link>
                  {t.customer_name && <div className="text-slate-500">+{t.customer_phone}</div>}
                </td>
                <td className="max-w-md p-2"><span className="text-slate-500">{t.last_dir === "out" ? "You: " : ""}</span>{(t.last_body ?? "").slice(0, 140)}</td>
                <td className="whitespace-nowrap p-2">{ksa(t.last_at)}</td>
                <td className="p-2">
                  {t.ref ? (
                    <Link href={`/admin/wa-leads?q=${t.ref}`} className="font-mono text-emerald-700">{t.ref}</Link>
                  ) : <span className="text-slate-300">—</span>}
                  {t.landing_path && <div className="font-mono text-slate-500">{t.landing_path}</div>}
                  {t.outcome && <div className="text-slate-500">{t.outcome}</div>}
                </td>
                <td className="p-2 text-right">{t.messages}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
