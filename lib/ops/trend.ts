// Six-month trend for the dashboard chart. Same money rules as lib/ops/dashboard.ts:
// revenue = SAR actually received on completed + paid rides; profit only where the driver cost is confirmed.
import { prisma } from "@/lib/prisma";

export type TrendPoint = { month: string; label: string; rides: number; revenue: number; profit: number; quotes: number; won: number };

export async function getTrend(months = 6): Promise<TrendPoint[]> {
  try {
    return await prisma.$queryRawUnsafe<TrendPoint[]>(
      `WITH m AS (
         SELECT generate_series(date_trunc('month', (now() AT TIME ZONE 'Asia/Riyadh')::date) - ($1::int - 1) * interval '1 month',
                                date_trunc('month', (now() AT TIME ZONE 'Asia/Riyadh')::date), interval '1 month')::date AS m
       ), q AS (
         SELECT * FROM quotations WHERE NOT is_test
       )
       SELECT m.m::text AS month, to_char(m.m, 'Mon') AS label,
         (SELECT count(*) FROM q WHERE status='completed' AND date_trunc('month', trip_date)::date = m.m)::int AS rides,
         (SELECT COALESCE(SUM(actual_amount_paid),0) FROM q WHERE status='completed' AND payment_status='paid'
             AND COALESCE(currency,'SAR')='SAR' AND date_trunc('month', trip_date)::date = m.m)::float AS revenue,
         (SELECT COALESCE(SUM(COALESCE(actual_amount_paid,0) - driver_cost - extra_cost),0) FROM q WHERE status='completed'
             AND financial_status='confirmed' AND COALESCE(currency,'SAR')='SAR' AND date_trunc('month', trip_date)::date = m.m)::float AS profit,
         (SELECT count(*) FROM q WHERE date_trunc('month', created_at AT TIME ZONE 'Asia/Riyadh')::date = m.m)::int AS quotes,
         (SELECT count(*) FROM q WHERE status IN ('confirmed','assigned','completed')
             AND date_trunc('month', created_at AT TIME ZONE 'Asia/Riyadh')::date = m.m)::int AS won
       FROM m ORDER BY m.m`,
      months,
    );
  } catch (e) {
    console.error("[trend] failed", e);
    return [];
  }
}
