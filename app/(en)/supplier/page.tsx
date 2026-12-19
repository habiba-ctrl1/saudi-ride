import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { listSupplierBookings } from "@/lib/supplier/access";

export const metadata: Metadata = { title: "Supplier Portal", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<string, string> = { pending: "Pending", confirmed: "Confirmed", completed: "Completed", cancelled: "Cancelled" };

export default async function SupplierPage() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { role?: string; partnerId?: string } | undefined;
  const role = user?.role;
  const partnerId = user?.partnerId ?? null;
  if (role !== "SUPPLIER" || !partnerId) redirect("/supplier/login");

  const rows = await listSupplierBookings(partnerId);
  const upcoming = rows.filter((r) => r.status !== "completed" && r.status !== "cancelled");
  const past = rows.filter((r) => r.status === "completed" || r.status === "cancelled");

  const Table = ({ items, empty }: { items: typeof rows; empty: string }) =>
    items.length === 0 ? (
      <p className="rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-500">{empty}</p>
    ) : (
      <div className="space-y-3">
        {items.map((r) => (
          <article key={String(r.reference)} className="rounded-xl border border-gray-200 bg-white p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-gray-900">{r.reference}</h3>
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">{STATUS_LABEL[String(r.status)] ?? r.status}</span>
            </div>
            <p className="mt-1 text-gray-800">{r.pickup} → {r.dropoff}</p>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-gray-600 sm:grid-cols-4">
              <div><dt className="font-semibold">Date</dt><dd>{r.trip_date ?? "—"} {r.trip_time ?? ""}</dd></div>
              <div><dt className="font-semibold">Passengers</dt><dd>{r.passengers ?? "—"}</dd></div>
              <div><dt className="font-semibold">Driver / vehicle</dt><dd>{r.driver_name ?? "—"}{r.vehicle_plate ? ` · ${r.vehicle_plate}` : ""}</dd></div>
              <div><dt className="font-semibold">Your cost</dt><dd>{r.supplier_cost != null ? `SAR ${r.supplier_cost}` : "To be agreed"}</dd></div>
              {r.passenger_name && <div className="col-span-2"><dt className="font-semibold">Lead passenger</dt><dd>{r.passenger_name}{r.passenger_phone ? ` · ${r.passenger_phone}` : ""}</dd></div>}
            </dl>
          </article>
        ))}
      </div>
    );

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <header>
          <h1 className="text-xl font-bold text-gray-900">Supplier Portal</h1>
          <p className="text-sm text-gray-500">Rides assigned to you and the agreed supplier cost.</p>
        </header>
        <section className="space-y-3"><h2 className="text-sm font-semibold text-gray-700">Upcoming</h2><Table items={upcoming} empty="No upcoming rides assigned to you." /></section>
        <section className="space-y-3"><h2 className="text-sm font-semibold text-gray-700">History</h2><Table items={past} empty="No completed rides yet." /></section>
      </div>
    </main>
  );
}
