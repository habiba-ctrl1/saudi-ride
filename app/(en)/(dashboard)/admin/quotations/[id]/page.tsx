import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getQuotationWithDriver } from "@/lib/supabase/quotations";
import { listComms } from "@/lib/ops/comms";
import { listAssignable } from "@/lib/ops/drivers";
import { getPkrRate } from "@/lib/ops/money";
import { listPayments } from "@/lib/ops/payments";
import { listVersions } from "@/lib/ops/versions";
import { listInvoices } from "@/lib/ops/invoices";
import { getTimeline, lifecycleState } from "@/lib/ops/events";
import { isConvertedToBooking } from "@/lib/ops/quote-stage";
import { prisma } from "@/lib/prisma";
import { assignmentHistory } from "@/lib/ops/assignments";
import { QuotationDetailClient } from "./QuotationDetailClient";

export const metadata: Metadata = { title: "Booking Record | Admin Dashboard" };
export const dynamic = "force-dynamic";

export default async function QuotationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { row, error } = await getQuotationWithDriver(id);
  if (error || !row) notFound();

  // Two waves: the DB pool is small (9) and the pooler is slow, so 7+ queries in parallel can time out waiting for a connection.
  const [comms, drivers, pkrRate, docs] = await Promise.all([
    listComms(id),
    listAssignable(),
    getPkrRate(),
    prisma.$queryRawUnsafe<{ id: string; kind: string; number: string; amount: number | null; created_at: string }[]>(
      `SELECT id::text, kind, number, amount::float, created_at::text FROM documents WHERE quotation_id=$1::uuid ORDER BY created_at DESC`, id),
  ]);
  const [timeline, payments, versions, invoices] = await Promise.all([getTimeline(id, row.created_at), listPayments(id), listVersions(id), listInvoices(id)]);

  const converted = isConvertedToBooking(row.status);
  const completed = row.status === "completed";
  const paid = row.payment_status === "paid" && (row.actual_amount_paid ?? 0) > 0;
  const lifecycle = lifecycleState({
    quoted: row.quoted_price != null,
    accepted: row.quote_stage === "accepted" || converted,
    confirmed: converted,
    driverAssigned: !!(row.partner_id || row.driver_name || row.assigned_driver_id),
    pickupSent: comms.some((c) => c.template === "pickup" && c.status === "sent"),
    completed,
    paid: completed && paid,
    receipt: docs.some((d) => d.kind === "receipt"),
    financialsClosed: completed && paid && row.financial_status === "confirmed",
  });

  const history = await assignmentHistory(row.id).catch(() => []);
  const ksa = (t: string | null) => (t ? new Date(t).toLocaleString("en-GB", { timeZone: "Asia/Riyadh", dateStyle: "medium", timeStyle: "short" }) : "");
  return (
    <>
      <QuotationDetailClient q={row} comms={comms} drivers={drivers} pkrRate={pkrRate} docs={docs} timeline={timeline} lifecycle={lifecycle} payments={payments} versions={versions} invoices={invoices} />
      <section className="mx-auto mt-6 max-w-6xl rounded-xl border border-slate-200 bg-white p-4" aria-labelledby="assign-hist">
        <h2 id="assign-hist" className="text-sm font-semibold text-slate-900">Assignment history</h2>
        {history.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">No driver or vehicle has been assigned yet.</p>
        ) : (
          <ul className="mt-2 space-y-2 text-xs text-slate-700">
            {history.map((h) => (
              <li key={h.id} className="rounded-lg border border-slate-200 p-2">
                <span className={h.status === "active" ? "font-semibold text-emerald-700" : "text-slate-500"}>{h.status === "active" ? "Current" : h.status === "replaced" ? "Replaced" : "Removed"}</span>
                {" · "}{h.driver_name ?? "—"}{h.driver_phone ? ` (${h.driver_phone})` : ""}{h.vehicle_plate ? ` · ${h.vehicle_plate}` : ""}
                {" · "}{h.source === "backfill" ? "recorded before history tracking" : `assigned ${ksa(h.created_at)}${h.created_by ? ` by ${h.created_by}` : ""}`}
                {h.closed_at ? ` · ended ${ksa(h.closed_at)}` : ""}
                {h.conflict_note && <div className="mt-1 text-amber-700">{h.conflict_note}</div>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
