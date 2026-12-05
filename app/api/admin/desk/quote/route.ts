import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { createDeskQuote, type DeskQuoteInput } from "@/lib/ops/desk";

// POST /api/admin/desk/quote — create a quotation from a pasted chat/email. Sends NOTHING to the customer.
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  const num = (v: unknown) => (v === "" || v == null ? null : Number(v));
  const str = (v: unknown, n = 300) => (v == null ? null : String(v).slice(0, n));
  const input: DeskQuoteInput = {
    channel: b.channel === "email" ? "email" : "whatsapp",
    customer_name: str(b.customer_name, 120) ?? "",
    customer_phone: str(b.customer_phone, 40) ?? "",
    customer_email: str(b.customer_email, 160),
    pickup: str(b.pickup) ?? "",
    dropoff: str(b.dropoff) ?? "",
    trip_date: str(b.trip_date, 10) ?? "",
    trip_time: str(b.trip_time, 5),
    trip_type: str(b.trip_type, 20),
    passengers: num(b.passengers),
    luggage: str(b.luggage),
    vehicle: str(b.vehicle, 20),
    price: Number(b.price),
    currency: str(b.currency, 3),
    payment: b.payment === "bank" ? "bank" : "cash",
    notes: str(b.notes, 1000),
    chat: str(b.chat, 8000),
  };
  try {
    const q = await createDeskQuote(input, auth.email ?? "admin");
    return NextResponse.json({ success: true, ...q });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Could not create the quotation" }, { status: 400 });
  }
}
