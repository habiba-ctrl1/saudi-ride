import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Car, CheckCircle2, Clock, Hourglass, Luggage, Users } from "lucide-react";
import { getSendLead, getUpcoming } from "@/lib/ops/upcoming";
import { isHotLead } from "@/lib/ops/lead-heat";
import { CityThumb } from "@/components/admin/crm/visuals";
import { SendPrice } from "@/components/admin/crm/SendPrice";
import { stampKsa } from "@/lib/ops/stamp";

export const metadata: Metadata = { title: "Send | Admin Dashboard" };
export const dynamic = "force-dynamic";

/** One screen for the phone, opened from the alert email: the trip, the price box, the ready message. */
export default async function SendPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const l = await getSendLead(id);
  if (!l) notFound();
  const given = l.price_line !== null;
  const past = l.days_left != null && l.days_left < 0;
  const { rows } = await getUpcoming({ sync: false });
  const next = rows.find((r) => r.kind === "lead" && r.id !== l.id && isHotLead(r)) ?? null;
  const day = l.trip_date ? new Date(`${l.trip_date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) : "Date not given yet";
  const when = l.days_left == null ? "" : l.days_left === 0 ? "Today" : l.days_left === 1 ? "Tomorrow" : past ? "Date passed" : `In ${l.days_left} days`;
  const missing = l.missing.filter((m) => m !== "name");
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">
      <Link href="/admin/upcoming" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"><ArrowLeft className="h-4 w-4" /> All leads</Link>
      <section className="crm-hero rounded-3xl p-5 text-white">
        <div className="flex items-start gap-4">
          <CityThumb dropoff={l.dropoff} pickup={l.pickup} className="h-20 w-20 ring-2 ring-white/40" />
          <div className="min-w-0 flex-1">
            <h1 dir="auto" className="text-xl font-extrabold sm:text-2xl">{l.customer_name || "No name"}</h1>
            <p className="font-semibold"><bdi>{l.pickup || "Pickup?"}</bdi> → <bdi>{l.dropoff || "Drop-off?"}</bdi></p>
            <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-white/90">
              <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" />{day}{l.trip_time ? `, ${l.trip_time.slice(0, 5)}` : ""}</span>
              {l.passengers != null && <span className="inline-flex items-center gap-1"><Users className="h-4 w-4" />{l.passengers}</span>}
              {l.luggage && <span className="inline-flex items-center gap-1"><Luggage className="h-4 w-4" />{l.luggage}</span>}
              {l.vehicle && <span className="inline-flex items-center gap-1"><Car className="h-4 w-4" />{l.vehicle}</span>}
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm font-bold">
          {when && <span className={`rounded-full px-3 py-1 ${l.days_left != null && l.days_left >= 0 && l.days_left <= 3 ? "bg-rose-600" : "bg-white/20"}`}>{when}</span>}
          {given ? <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-emerald-800"><CheckCircle2 className="h-4 w-4" />Price given{l.price_line ? `: ${l.price_line}` : ""}{l.sent_at ? `, ${stampKsa(l.sent_at)}` : ""}</span>
            : <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-300 px-3 py-1 text-amber-950"><Hourglass className="h-4 w-4" />No price yet</span>}
          {l.booked && <span className="rounded-full bg-white px-3 py-1 text-emerald-800">Booked</span>}
          <Link href={`/admin/leads/${l.id}`} className="ml-auto underline underline-offset-4">{l.reference}</Link>
        </div>
      </section>
      {(l.notes || l.raw_text) && <details className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-700"><summary className="cursor-pointer font-semibold">What the customer wrote</summary><p dir="auto" className="mt-2 whitespace-pre-wrap">{[l.raw_text, l.notes].filter(Boolean).join("\n\n")}</p></details>}
      {past ? (
        <p className="rounded-2xl border border-violet-200 bg-violet-50 p-5 text-sm text-violet-900">The travel date has passed. Use <Link className="font-bold underline" href="/admin/old-rides/leads">Old leads</Link> for the sorry message or to close it.</p>
      ) : (
        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <SendPrice key={l.id} start={given ? "follow" : !l.pickup || !l.dropoff ? "ask" : "price"} next={next ? { href: `/admin/send/${next.id}`, name: next.customer_name || "next lead" } : null}
            lead={{ id: l.id, kind: "lead", booking_id: null, customer_name: l.customer_name, customer_phone: l.customer_phone, customer_email: l.customer_email, language: l.language, pickup: l.pickup, dropoff: l.dropoff,
              trip_date: l.trip_date, trip_time: l.trip_time, trip_type: l.trip_type, passengers: l.passengers, luggage: l.luggage, vehicle: l.vehicle, missing, price_line: l.price_line }} />
        </section>
      )}
    </div>
  );
}
