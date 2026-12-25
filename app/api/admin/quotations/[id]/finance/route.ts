import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { prisma } from "@/lib/prisma";
import { logEvent } from "@/lib/ops/events";
import { recordPayment } from "@/lib/ops/payments";
import { checkAssignment, confirmText, recordAssignment, syncActiveAssignmentDetails, type AssignmentCheck } from "@/lib/ops/assignments";

type Body = {
  partner_id?: string | null;
  partner_share_pct?: number | null;
  driver_name?: string | null;
  driver_phone?: string | null;
  vehicle_plate?: string | null;
  vehicle_detail?: string | null;
  actual_amount_paid?: number | null;
  payment_method_used?: string | null;
  payment_status?: "unpaid" | "partial" | "paid";
  driver_cost?: number | null;
  extra_cost?: number | null;
  /** Admin saw the replace/conflict warning (409 needs_confirmation) and chose to save anyway. */
  confirm_assignment?: boolean;
};

const NUM = ["partner_share_pct", "actual_amount_paid", "driver_cost", "extra_cost"] as const;

// PATCH /api/admin/quotations/[id]/finance — driver/vendor assignment + payment + costs for one ride.
// Margin is never typed: it is always customer paid − driver cost − extra cost (computed everywhere).
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id } = await params;
  const b = (await request.json().catch(() => null)) as Body | null;
  if (!b) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  for (const k of NUM) {
    const v = b[k];
    if (v !== undefined && v !== null && (typeof v !== "number" || !Number.isFinite(v) || v < 0)) {
      return NextResponse.json({ error: `${k} must be a non-negative number` }, { status: 400 });
    }
  }
  if (b.partner_share_pct != null && b.partner_share_pct > 100) return NextResponse.json({ error: "Share cannot exceed 100%" }, { status: 400 });
  if (b.payment_status && !["unpaid", "partial", "paid"].includes(b.payment_status)) return NextResponse.json({ error: "Invalid payment status" }, { status: 400 });

  const cur = await prisma.$queryRawUnsafe<{ id: string }[]>(`SELECT id::text FROM quotations WHERE id=$1::uuid`, id);
  if (!cur.length) return NextResponse.json({ error: "Quotation not found" }, { status: 404 });

  // Assigning a driver from the directory fills name/phone and the default share unless overridden.
  let driverName = b.driver_name, driverPhone = b.driver_phone, share = b.partner_share_pct;
  if (b.partner_id) {
    const p = await prisma.$queryRawUnsafe<{ name: string; phone: string | null; default_share_pct: number }[]>(
      `SELECT name, phone, default_share_pct::float FROM partners WHERE id=$1::uuid`, b.partner_id);
    if (!p.length) return NextResponse.json({ error: "Driver not found" }, { status: 404 });
    driverName ??= p[0].name;
    driverPhone ??= p[0].phone;
    share ??= p[0].default_share_pct;
  }

  // Assignment protection (runs BEFORE anything is written): replacing/removing an existing driver or a
  // possible driver/vehicle/supplier overlap needs an explicit confirmation from the admin.
  const confirmed = b.confirm_assignment === true;
  delete b.confirm_assignment;
  const touchesAssignment = b.partner_id !== undefined || driverName !== undefined || driverPhone !== undefined || b.vehicle_plate !== undefined;
  let chk: AssignmentCheck | null = null;
  let nextAssignment: Parameters<typeof recordAssignment>[1] | null = null;
  if (touchesAssignment) {
    const c = (await prisma.$queryRawUnsafe<{ partner_id: string | null; driver_name: string | null; driver_phone: string | null; vehicle_plate: string | null; vehicle_detail: string | null }[]>(
      `SELECT partner_id::text, driver_name, driver_phone, vehicle_plate, vehicle_detail FROM quotations WHERE id=$1::uuid`, id))[0];
    nextAssignment = {
      partner_id: b.partner_id !== undefined ? b.partner_id || null : c.partner_id,
      driver_name: driverName !== undefined ? driverName || null : c.driver_name,
      driver_phone: driverPhone !== undefined ? driverPhone || null : c.driver_phone,
      vehicle_plate: b.vehicle_plate !== undefined ? b.vehicle_plate || null : c.vehicle_plate,
      vehicle_detail: b.vehicle_detail !== undefined ? b.vehicle_detail || null : c.vehicle_detail,
    };
    chk = await checkAssignment(id, nextAssignment);
    if (chk.changed && (chk.replacing || chk.clearing || chk.conflicts.length) && !confirmed) {
      return NextResponse.json({
        error: "Please confirm this assignment change.",
        needs_confirmation: true, confirm_text: confirmText(chk),
        replacing: chk.replacing, clearing: chk.clearing, current: chk.current, conflicts: chk.conflicts,
      }, { status: 409 });
    }
  }

  // Money received goes through the payments ledger (never a bare overwrite). `actual_amount_paid` here means
  // "total received so far": the difference to the ledger becomes a new payment. Reducing it requires voiding a payment.
  if (b.payment_status && b.actual_amount_paid === undefined) {
    return NextResponse.json({ error: "Payment status is derived from recorded payments — record a payment instead" }, { status: 400 });
  }
  const paymentTouched = b.actual_amount_paid !== undefined && b.actual_amount_paid !== null;
  if (paymentTouched) {
    const ledger = await prisma.$queryRawUnsafe<{ sum: number; n: number }[]>(
      `SELECT COALESCE(SUM(amount) FILTER (WHERE voided_at IS NULL),0)::float sum, count(*)::int n FROM payments WHERE quotation_id=$1::uuid`, id);
    const have = ledger[0].sum;
    const want = b.actual_amount_paid as number;
    if (want > have + 0.005) {
      try {
        await recordPayment(id, { amount: Math.round((want - have) * 100) / 100, method: b.payment_method_used, closes_balance: b.payment_status === "paid" }, auth.email);
      } catch (e) {
        return NextResponse.json({ error: e instanceof Error ? e.message : "Could not record payment" }, { status: 400 });
      }
    } else if (want < have - 0.005) {
      return NextResponse.json({ error: `SAR ${have} is already recorded as received. To correct it, void the wrong payment in the Payments list.` }, { status: 400 });
    } else if (want === 0 && ledger[0].n === 0) {
      // Settled write-off (ride done, nothing collected, costs confirmed) — the only case where 0 is stored directly.
      await prisma.$executeRawUnsafe(`UPDATE quotations SET actual_amount_paid=0, updated_at=now() WHERE id=$1::uuid`, id);
    }
  }
  delete b.actual_amount_paid;
  delete b.payment_method_used;
  delete b.payment_status;


  const sets: string[] = [];
  const vals: unknown[] = [id];
  const add = (col: string, v: unknown, cast = "") => { vals.push(v); sets.push(`${col}=$${vals.length}${cast}`); };
  if (b.partner_id !== undefined) add("partner_id", b.partner_id, "::uuid");
  if (driverName !== undefined) add("driver_name", driverName);
  if (driverPhone !== undefined) add("driver_phone", driverPhone);
  if (share !== undefined) add("partner_share_pct", share, "::numeric");
  if (b.vehicle_plate !== undefined) add("vehicle_plate", b.vehicle_plate || null);
  if (b.vehicle_detail !== undefined) add("vehicle_detail", b.vehicle_detail || null);
  if (b.extra_cost !== undefined) add("extra_cost", b.extra_cost ?? 0, "::numeric");
  if (b.driver_cost !== undefined) {
    add("driver_cost", b.driver_cost, "::numeric");
    sets.push(`financial_status='${b.driver_cost == null ? "required" : "confirmed"}'`);
  }
  if (!sets.length) return paymentTouched ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Nothing to update" }, { status: 400 });

  sets.push("updated_at=now()");
  await prisma.$executeRawUnsafe(`UPDATE quotations SET ${sets.join(", ")} WHERE id=$1::uuid`, ...vals);
  // keep the legacy `profit` column equal to the computed margin (second statement: sees the new values)
  await prisma.$executeRawUnsafe(
    `UPDATE quotations SET profit = CASE WHEN driver_cost IS NOT NULL THEN COALESCE(actual_amount_paid,0)-driver_cost-extra_cost END WHERE id=$1::uuid`, id);
  if (chk?.changed && nextAssignment) {
    const cost = (await prisma.$queryRawUnsafe<{ c: number | null }[]>(`SELECT driver_cost::float c FROM quotations WHERE id=$1::uuid`, id))[0]?.c ?? null;
    await recordAssignment(id, nextAssignment, chk, auth.email, cost);
    if (chk.conflicts.length) await logEvent(id, "assignment_conflict_confirmed", chk.conflicts.map((c) => c.quote_reference).join(", "));
  } else {
    await syncActiveAssignmentDetails(id, b.vehicle_detail === undefined ? undefined : b.vehicle_detail || null, b.driver_cost);
  }
  if (b.partner_id !== undefined) await logEvent(id, "driver_assigned", driverName ?? null);
  if (b.driver_cost !== undefined) await logEvent(id, "costs_saved", b.driver_cost == null ? "cost cleared" : `driver cost SAR ${b.driver_cost}${b.extra_cost ? `, extra SAR ${b.extra_cost}` : ""}`);
  return NextResponse.json({ success: true });
}
