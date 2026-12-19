import { Metadata } from "next";
import Link from "next/link";
import { listAssignable } from "@/lib/ops/drivers";
import { incompleteRides, vendorLedgerTotals } from "@/lib/ops/sheet-import";
import { ImportClient } from "./ImportClient";

export const metadata: Metadata = { title: "Driver sheet import | Admin Dashboard" };
export const dynamic = "force-dynamic";

export default async function DriverSheetImportPage() {
  const [drivers, vendor, missing] = await Promise.all([
    listAssignable().catch(() => []),
    vendorLedgerTotals(),
    incompleteRides().catch(() => []),
  ]);
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Driver sheet → CRM</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-500">
          Copy the rows from a driver&apos;s sheet and paste them here. The CRM matches every row to the client by phone number first and shows you
          the result. Nothing is saved until you press <b>Save ticked rows</b>, and no client gets an email.
        </p>
      </div>
      <ImportClient drivers={drivers.map((d) => ({ id: d.id, name: d.name, kind: d.kind, share: d.default_share_pct }))} vendor={vendor} />

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">Rides missing details ({missing.length})</h2>
          <span className="text-xs text-slate-500">Open a ride and fill in what is missing. The list updates by itself.</span>
        </div>
        {missing.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Nothing missing. Every ride has a name, price, driver and money recorded.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-slate-500"><th className="py-2 pr-3">Ride</th><th className="pr-3">Client</th><th className="pr-3">Route</th><th className="pr-3">Date</th><th>Missing</th></tr></thead>
              <tbody>
                {missing.map((m) => (
                  <tr key={m.id} className="border-t border-slate-100">
                    <td className="py-2 pr-3"><Link href={`/admin/quotations/${m.id}`} className="font-semibold text-emerald-700 hover:underline">{m.ref}</Link></td>
                    <td className="pr-3">{m.name ?? "—"}<div className="text-xs text-slate-400">{m.phone}</div></td>
                    <td className="pr-3 text-slate-600">{m.route}</td>
                    <td className="pr-3 whitespace-nowrap text-slate-600">{m.trip_date ?? "—"}</td>
                    <td><div className="flex flex-wrap gap-1">{m.missing.map((x) => <span key={x} className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-200">{x}</span>)}</div></td>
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
