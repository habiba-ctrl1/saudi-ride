import { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { emailTransportInfo } from "@/lib/notifications";
import { trustpilotInviteEmail } from "@/lib/reviews";
import { EmailTestButton } from "./EmailTestButton";

export const metadata: Metadata = { title: "Email check | Admin Dashboard" };
export const dynamic = "force-dynamic";

type Row = { id: string; quotation_id: string | null; ref: string | null; name: string | null; template: string; recipient: string | null; status: string; error: string | null; created_at: string };

const ksa = (s: string) => {
  const d = new Date(s.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00"));
  return Number.isNaN(d.getTime()) ? s.slice(0, 16) : d.toLocaleString("en-GB", { timeZone: "Asia/Riyadh", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
};

export default async function EmailCheckPage() {
  const info = emailTransportInfo();
  const [rows, counts] = await Promise.all([
    prisma.$queryRawUnsafe<Row[]>(
      `SELECT l.id::text, l.quotation_id::text, q.quote_reference ref, q.customer_name name, l.template, l.recipient, l.status, l.error, l.created_at::text
         FROM communication_log l LEFT JOIN quotations q ON q.id = l.quotation_id
        WHERE l.channel = 'email' ORDER BY l.created_at DESC LIMIT 25`),
    prisma.$queryRawUnsafe<{ sent: number; failed: number }[]>(
      `SELECT count(*) FILTER (WHERE status='sent')::int sent, count(*) FILTER (WHERE status='failed')::int failed
         FROM communication_log WHERE channel = 'email' AND created_at > now() - interval '30 days'`),
  ]);
  const c = counts[0] ?? { sent: 0, failed: 0 };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Email check</h1>
        <p className="text-sm text-slate-500">Is the CRM able to send emails? Press the button: one test email goes to your own address, never to a customer.</p>
      </div>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Mail setup</div>
          <div className={`mt-1 text-base font-bold ${info.mode === "none" ? "text-rose-600" : "text-slate-900"}`}>
            {info.mode === "none" ? "Not set up" : info.mode === "smtp" ? `Mail server ${info.host}` : "Gmail"}
          </div>
          <div className="text-xs text-slate-500">Sends as {info.from}</div>
          <div className={`mt-1 text-xs font-semibold ${trustpilotInviteEmail() ? "text-emerald-700" : "text-rose-600"}`}>Trustpilot invitations: {trustpilotInviteEmail() ? "ON" : "OFF (TRUSTPILOT_INVITE_EMAIL is missing on this server)"}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Sent to customers, last 30 days</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">{c.sent}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Failed, last 30 days</div>
          <div className={`mt-1 text-2xl font-bold ${c.failed ? "text-rose-600" : "text-slate-900"}`}>{c.failed}</div>
        </div>
      </section>

      <EmailTestButton />

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-base font-semibold text-slate-900">Last 25 customer emails</h2>
        {rows.length === 0 ? <p className="text-sm text-slate-500">No customer email has been sent from the CRM yet.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-slate-400"><tr><th className="p-2">When</th><th className="p-2">Booking</th><th className="p-2">What</th><th className="p-2">To</th><th className="p-2">Result</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className="align-top">
                    <td className="p-2 whitespace-nowrap text-xs text-slate-500">{ksa(r.created_at)}</td>
                    <td className="p-2 text-xs">{r.quotation_id ? <Link className="font-semibold text-slate-900 hover:text-emerald-700" href={`/admin/quotations/${r.quotation_id}`}>{r.name ?? "—"}</Link> : <span className="text-slate-500">—</span>}<div className="text-slate-400">{r.ref}</div></td>
                    <td className="p-2 text-xs text-slate-600">{r.template}</td>
                    <td className="p-2 text-xs text-slate-600">{r.recipient}</td>
                    <td className="p-2 text-xs">{r.status === "sent" ? <span className="font-semibold text-emerald-700">✓ Sent</span> : <span className="font-semibold text-rose-600">✗ Failed: {r.error}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
