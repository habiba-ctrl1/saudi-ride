// Everything behind us, in one place (/admin/old-rides). Read-only; nothing here is ever shown as urgent.
import { prisma } from "@/lib/prisma";
import { ACTIVE_DAYS } from "@/lib/ops/active-window";
import { ksaToday } from "@/lib/ops/upcoming";

export type OldRide = {
  id: string; ref: string; name: string; phone: string | null; email: string | null; pickup: string; dropoff: string; trip_date: string; days_ago: number; status: string;
  price: number | null; currency: string; paid: number | null; driver_name: string | null; partner_id: string | null; driver_cost: number | null; extra_cost: number; asked_at: string | null;
};
const COLS = `q.id::text, q.quote_reference ref, q.customer_name name, q.customer_phone phone, q.customer_email email, q.pickup_location pickup, q.drop_location dropoff, q.trip_date::text,
  ($1::date - q.trip_date)::int days_ago, q.status::text, q.quoted_price::float price, COALESCE(q.currency,'SAR') currency, q.actual_amount_paid::float paid, q.driver_name, q.partner_id::text,
  q.driver_cost::float driver_cost, COALESCE(q.extra_cost,0)::float extra_cost, CASE WHEN q.followup_at >= (q.trip_date + 1)::timestamptz THEN q.followup_at::text END asked_at`;

/** toCheck: the date passed and nobody said whether the ride happened. done: every completed ride. */
export async function getOldRides(): Promise<{ toCheck: OldRide[]; done: OldRide[] }> {
  const today = ksaToday();
  const toCheck = await prisma.$queryRawUnsafe<OldRide[]>(
    `SELECT ${COLS} FROM quotations q WHERE NOT COALESCE(q.is_test,false) AND (
        (q.status::text IN ('new','quoted') AND q.trip_date < $1::date)
        OR (q.status::text IN ('confirmed','assigned') AND GREATEST(q.trip_date, q.return_date) < $1::date - ${ACTIVE_DAYS}))
      ORDER BY q.trip_date DESC LIMIT 200`, today);
  const done = await prisma.$queryRawUnsafe<OldRide[]>(
    `SELECT ${COLS} FROM quotations q WHERE NOT COALESCE(q.is_test,false) AND q.status::text = 'completed' ORDER BY q.trip_date DESC LIMIT 1000`, today);
  return { toCheck, done };
}

