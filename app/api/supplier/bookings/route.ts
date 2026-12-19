import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { listSupplierBookings } from "@/lib/supplier/access";

export const dynamic = "force-dynamic";

// GET /api/supplier/bookings — the signed-in supplier's own assigned rides, cost-only fields.
// Partner id comes from the signed session only; any id in the query string is ignored.
export async function GET() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { role?: string; partnerId?: string } | undefined;
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "SUPPLIER" || !user.partnerId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return NextResponse.json({ bookings: await listSupplierBookings(user.partnerId) });
}
