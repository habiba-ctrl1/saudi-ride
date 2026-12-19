import { prisma } from "@/lib/prisma";

// Driver / vehicle assignment protection (Stage 1, 2026-11-22).
// - `assignments` is append-only history: an assignment is never overwritten, the old row is closed
//   ('replaced' / 'unassigned') and a new 'active' row is written.
// - Before a change is saved, checkAssignment() lists (a) other live rides whose window overlaps and
//   that use the same driver phone, vehicle plate or supplier, and (b) the assignment being replaced.
//   The API refuses to save until the admin confirms those warnings (409 needs_confirmation).
// Ride window: trip_date(+trip_time) in KSA; ends at return_date end-of-day, else start+6h, else end of
// trip day. It is a planning heuristic, not a measured trip duration — the UI says "possible conflict".

export const normPhone = (v?: string | null) => {
  const d = (v ?? "").replace(/\D/g, "").slice(-9);
  return d.length >= 7 ? d : null;
};
export const normPlate = (v?: string | null) => {
  const p = (v ?? "").toUpperCase().replace(/[\s-]/g, "");
  return p || null;
};

const WINDOW_SQL = `
  CASE WHEN q.trip_date IS NULL THEN NULL
       WHEN q.trip_time IS NOT NULL THEN ((q.trip_date + q.trip_time) AT TIME ZONE 'Asia/Riyadh')
       ELSE (q.trip_date::timestamp AT TIME ZONE 'Asia/Riyadh') END AS starts_at,
  CASE WHEN q.trip_date IS NULL THEN NULL
       WHEN q.return_date IS NOT NULL AND q.return_date >= q.trip_date THEN ((q.return_date + 1)::timestamp AT TIME ZONE 'Asia/Riyadh')
       WHEN q.trip_time IS NOT NULL THEN ((q.trip_date + q.trip_time) AT TIME ZONE 'Asia/Riyadh') + interval '6 hours'
       ELSE ((q.trip_date + 1)::timestamp AT TIME ZONE 'Asia/Riyadh') END AS ends_at`;

export type ProposedAssignment = {
  partner_id: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  vehicle_plate: string | null;
  vehicle_detail: string | null;
};

export type AssignmentConflict = {
  quotation_id: string;
  quote_reference: string | null;
  customer_name: string | null;
  trip_date: string | null;
  trip_time: string | null;
  route: string;
  driver_name: string | null;
  vehicle_plate: string | null;
  matched_on: ("driver" | "vehicle" | "supplier")[];
};

export type AssignmentCheck = {
  changed: boolean;
  current: ProposedAssignment | null;
  replacing: boolean;
  clearing: boolean;
  conflicts: AssignmentConflict[];
  window: { starts_at: string | null; ends_at: string | null };
};

const same = (a?: string | null, b?: string | null) => (a ?? "").trim() === (b ?? "").trim();

export async function checkAssignment(quotationId: string, next: ProposedAssignment): Promise<AssignmentCheck> {
  const cur = await prisma.$queryRawUnsafe<(ProposedAssignment & { starts_at: string | null; ends_at: string | null })[]>(
    `SELECT q.partner_id::text, q.driver_name, q.driver_phone, q.vehicle_plate, q.vehicle_detail,
            w.starts_at::text, w.ends_at::text
       FROM quotations q CROSS JOIN LATERAL (SELECT ${WINDOW_SQL}) w WHERE q.id = $1::uuid`, quotationId);
  if (!cur.length) throw new Error("Quotation not found");
  const c = cur[0];
  const hasCur = !!(c.partner_id || c.driver_name || c.vehicle_plate);
  const hasNext = !!(next.partner_id || next.driver_name || next.vehicle_plate);
  const changed = !(same(c.partner_id, next.partner_id) && same(c.driver_name, next.driver_name)
    && normPhone(c.driver_phone) === normPhone(next.driver_phone) && normPlate(c.vehicle_plate) === normPlate(next.vehicle_plate));
  const window = { starts_at: c.starts_at, ends_at: c.ends_at };

  let conflicts: AssignmentConflict[] = [];
  if (changed && hasNext && c.starts_at && c.ends_at) {
    const phone = normPhone(next.driver_phone);
    const plate = normPlate(next.vehicle_plate);
    const rows = await prisma.$queryRawUnsafe<(Omit<AssignmentConflict, "matched_on" | "route"> & { pickup: string | null; dropoff: string | null; m_driver: boolean; m_vehicle: boolean; m_supplier: boolean })[]>(
      `SELECT q.id::text AS quotation_id, q.quote_reference, q.customer_name, q.trip_date::text, to_char(q.trip_time, 'HH24:MI') AS trip_time,
              q.pickup_location AS pickup, q.drop_location AS dropoff, a.driver_name, a.vehicle_plate,
              ($3::text IS NOT NULL AND a.driver_phone_norm = $3) AS m_driver,
              ($4::text IS NOT NULL AND a.vehicle_plate_norm = $4) AS m_vehicle,
              ($5::uuid IS NOT NULL AND a.partner_id = $5::uuid AND (a.driver_phone_norm IS NULL OR $3::text IS NULL OR a.driver_phone_norm = $3)) AS m_supplier
         FROM assignments a JOIN quotations q ON q.id = a.quotation_id
        WHERE a.status = 'active' AND a.quotation_id <> $1::uuid
          AND q.status::text NOT IN ('cancelled') AND COALESCE(q.is_test, false) = false
          AND a.starts_at IS NOT NULL AND a.ends_at IS NOT NULL
          AND a.starts_at < $6::timestamptz AND a.ends_at > $2::timestamptz
          AND ( ($3::text IS NOT NULL AND a.driver_phone_norm = $3)
             OR ($4::text IS NOT NULL AND a.vehicle_plate_norm = $4)
             OR ($5::uuid IS NOT NULL AND a.partner_id = $5::uuid AND (a.driver_phone_norm IS NULL OR $3::text IS NULL OR a.driver_phone_norm = $3)) )
        ORDER BY a.starts_at`,
      quotationId, c.starts_at, phone, plate, next.partner_id, c.ends_at);
    conflicts = rows.map((r) => ({
      quotation_id: r.quotation_id, quote_reference: r.quote_reference, customer_name: r.customer_name,
      trip_date: r.trip_date, trip_time: r.trip_time, route: `${r.pickup ?? "?"} → ${r.dropoff ?? "?"}`,
      driver_name: r.driver_name, vehicle_plate: r.vehicle_plate,
      matched_on: [r.m_driver && "driver", r.m_vehicle && "vehicle", r.m_supplier && "supplier"].filter(Boolean) as AssignmentConflict["matched_on"],
    }));
  }
  return {
    changed,
    current: hasCur ? { partner_id: c.partner_id, driver_name: c.driver_name, driver_phone: c.driver_phone, vehicle_plate: c.vehicle_plate, vehicle_detail: c.vehicle_detail } : null,
    replacing: changed && hasCur && hasNext,
    clearing: changed && hasCur && !hasNext,
    conflicts,
    window,
  };
}

export function confirmText(chk: AssignmentCheck): string {
  const lines: string[] = [];
  if (chk.replacing && chk.current) lines.push(`This ride already has ${chk.current.driver_name ?? "a driver"}${chk.current.vehicle_plate ? ` (${chk.current.vehicle_plate})` : ""} assigned. Replace it? The old assignment is kept in history.`);
  if (chk.clearing && chk.current) lines.push(`This removes ${chk.current.driver_name ?? "the current driver"} from the ride. The old assignment is kept in history.`);
  if (chk.conflicts.length) {
    lines.push(`Possible conflict — the same ${[...new Set(chk.conflicts.flatMap((c) => c.matched_on))].join("/")} is on ${chk.conflicts.length} other ride(s) at an overlapping time:`);
    for (const c of chk.conflicts.slice(0, 5)) lines.push(`• ${c.quote_reference ?? "?"} ${c.trip_date ?? ""} ${c.trip_time ?? ""} ${c.customer_name ?? ""} — ${c.route} (${c.matched_on.join(", ")})`);
  }
  lines.push("Save anyway?");
  return lines.join("\n");
}

/** Close the active row (if any) and write the new one. Never updates an old row's assignment data. */
export async function recordAssignment(quotationId: string, next: ProposedAssignment, chk: AssignmentCheck, actor: string, supplierCost: number | null) {
  const note = chk.conflicts.length
    ? `Confirmed despite ${chk.conflicts.length} possible conflict(s): ${chk.conflicts.map((c) => `${c.quote_reference} (${c.matched_on.join("/")})`).join(", ")}`
    : null;
  const hasNext = !!(next.partner_id || next.driver_name || next.vehicle_plate);
  await prisma.$transaction([
    prisma.$executeRawUnsafe(
      `UPDATE assignments SET status = $2, closed_at = now(), closed_by = $3 WHERE quotation_id = $1::uuid AND status = 'active'`,
      quotationId, hasNext ? "replaced" : "unassigned", actor),
    ...(hasNext ? [prisma.$executeRawUnsafe(
      `INSERT INTO assignments (quotation_id, partner_id, driver_name, driver_phone, driver_phone_norm, vehicle_plate, vehicle_plate_norm,
                                vehicle_detail, supplier_cost, starts_at, ends_at, status, conflict_note, source, created_by)
       VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, $9::numeric, $10::timestamptz, $11::timestamptz, 'active', $12, 'admin', $13)`,
      quotationId, next.partner_id, next.driver_name, next.driver_phone, normPhone(next.driver_phone), next.vehicle_plate, normPlate(next.vehicle_plate),
      next.vehicle_detail, supplierCost, chk.window.starts_at, chk.window.ends_at, note, actor)] : []),
  ]);
}

/** Keep the active row's non-identity details (vehicle description, cost) in step without creating history noise. */
export async function syncActiveAssignmentDetails(quotationId: string, vehicleDetail: string | null | undefined, supplierCost: number | null | undefined) {
  if (vehicleDetail === undefined && supplierCost === undefined) return;
  await prisma.$executeRawUnsafe(
    `UPDATE assignments SET vehicle_detail = CASE WHEN $2::boolean THEN $3::text ELSE vehicle_detail END,
                            supplier_cost = CASE WHEN $4::boolean THEN $5::numeric ELSE supplier_cost END
      WHERE quotation_id = $1::uuid AND status = 'active'`,
    quotationId, vehicleDetail !== undefined, vehicleDetail ?? null, supplierCost !== undefined, supplierCost ?? null);
}

export async function assignmentHistory(quotationId: string) {
  return prisma.$queryRawUnsafe<{ id: string; driver_name: string | null; driver_phone: string | null; vehicle_plate: string | null; status: string; conflict_note: string | null; source: string; created_by: string | null; created_at: string; closed_at: string | null }[]>(
    `SELECT id::text, driver_name, driver_phone, vehicle_plate, status, conflict_note, source, created_by, created_at::text, closed_at::text
       FROM assignments WHERE quotation_id = $1::uuid ORDER BY created_at DESC`, quotationId);
}
