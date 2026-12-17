import { prisma } from "@/lib/prisma";

// Cost-only data access for FUTURE suppliers (role SUPPLIER, supplier_users table). Rules:
//  - the partner id ALWAYS comes from the signed-in session, never from the request;
//  - only rides with an ACTIVE assignment to that partner are returned;
//  - columns are an explicit allowlist (SUPPLIER_FIELDS). Customer selling price, payments, margin, profit,
//    share %, admin notes, customer email and any other supplier's data are never selected;
//  - passenger name/phone only while the ride is upcoming (trip date >= yesterday, not cancelled/completed).
// Asim's /vendor portal does NOT use this file and is unchanged.

export const SUPPLIER_FIELDS = [
  "reference", "status", "trip_date", "trip_time", "return_date", "trip_type", "pickup", "dropoff",
  "passengers", "vehicle_requested", "driver_name", "vehicle_plate", "vehicle_detail", "supplier_cost",
  "passenger_name", "passenger_phone",
] as const;

export type SupplierBooking = Record<(typeof SUPPLIER_FIELDS)[number], string | number | null>;

export async function listSupplierBookings(partnerId: string, opts: { includeTest?: boolean } = {}): Promise<SupplierBooking[]> {
  if (!/^[0-9a-f-]{36}$/i.test(partnerId)) return [];
  const rows = await prisma.$queryRawUnsafe<SupplierBooking[]>(
    `SELECT q.quote_reference AS reference,
            CASE q.status::text WHEN 'completed' THEN 'completed' WHEN 'cancelled' THEN 'cancelled'
                                WHEN 'confirmed' THEN 'confirmed' WHEN 'assigned' THEN 'confirmed' ELSE 'pending' END AS status,
            q.trip_date::text, to_char(q.trip_time, 'HH24:MI') AS trip_time, q.return_date::text, q.trip_type::text,
            q.pickup_location AS pickup, q.drop_location AS dropoff, q.passengers_count AS passengers,
            q.vehicle_type_requested::text AS vehicle_requested,
            a.driver_name, a.vehicle_plate, a.vehicle_detail, a.supplier_cost::float AS supplier_cost,
            CASE WHEN up.ok THEN q.customer_name END AS passenger_name,
            CASE WHEN up.ok THEN q.customer_phone END AS passenger_phone
       FROM assignments a
       JOIN quotations q ON q.id = a.quotation_id
       CROSS JOIN LATERAL (SELECT (q.status::text NOT IN ('cancelled','completed')
                                   AND q.trip_date >= ((now() AT TIME ZONE 'Asia/Riyadh')::date - 1)) AS ok) up
      WHERE a.status = 'active' AND a.partner_id = $1::uuid AND ($2::boolean OR COALESCE(q.is_test, false) = false)
      ORDER BY q.trip_date DESC NULLS LAST, q.trip_time DESC NULLS LAST
      LIMIT 500`, partnerId, opts.includeTest === true); // includeTest: isolation test script only
  // Defence in depth: strip anything not on the allowlist even if the query above is edited later.
  return rows.map((r) => Object.fromEntries(SUPPLIER_FIELDS.map((k) => [k, (r as Record<string, unknown>)[k] ?? null])) as SupplierBooking);
}
