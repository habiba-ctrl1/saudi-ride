import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { createQuotation, listQuotations, type QuotationFilters, type TripType } from "@/lib/supabase/quotations";
import type { DriverVehicleType } from "@/lib/supabase/drivers";
import { sendEmail, recordNotificationFailure } from "@/lib/notifications";
import { clientQuotationEmail } from "@/lib/email/templates";
import { leadAlertEmail } from "@/lib/email/lead-alert";
import { captureLead } from "@/lib/ops/lead-capture";

const adminEmail = process.env.ADMIN_EMAIL || "infotaxisaudiarabia@gmail.com";

const TRIP_TYPES: TripType[] = ["one_way", "round_trip", "event", "multi_day", "airport_transfer", "hourly"];
const VEHICLE_TYPES: DriverVehicleType[] = ["sedan", "suv", "van", "bus", "limousine"];

// Public: customer requests a quote (homepage booking form, route pages)
export async function POST(request: Request) {
  try {
    const body = await request.json();

    const customerName = String(body.customerName ?? body.customer_name ?? "").trim();
    const customerPhone = String(body.customerPhone ?? body.customer_phone ?? "").trim();
    const pickup = String(body.pickup ?? body.pickup_location ?? "").trim();
    const dropoff = String(body.dropoff ?? body.drop_location ?? "").trim();
    const tripDate = String(body.travelDate ?? body.trip_date ?? "").trim();

    // customerEmail is optional here — this endpoint also serves the recovery
    // lead form (RecoveryLeadForm.tsx), which deliberately doesn't require an
    // email (emergency/roadside use case). Forms that need email required
    // (booking-form.tsx, /book wizard) enforce it client-side before posting.
    const customerEmail = String(body.customerEmail ?? "").trim();

    if (!customerName || !customerPhone || !pickup || !dropoff || !tripDate) {
      return NextResponse.json(
        { error: "Missing required fields: customerName, customerPhone, pickup, dropoff, travelDate" },
        { status: 400 }
      );
    }
    if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      return NextResponse.json({ error: "Please provide a valid customerEmail" }, { status: 400 });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tripDate)) {
      return NextResponse.json({ error: "travelDate must be YYYY-MM-DD" }, { status: 400 });
    }
    if (!/^\+?[0-9\s-]{8,20}$/.test(customerPhone)) {
      return NextResponse.json({ error: "Invalid phone number" }, { status: 400 });
    }

    const tripType = TRIP_TYPES.includes(body.tripType) ? (body.tripType as TripType) : "one_way";
    const vehicleType = VEHICLE_TYPES.includes(body.vehicleType) ? (body.vehicleType as DriverVehicleType) : null;
    const passengers = Number(body.passengers ?? body.passengers_count);

    const { row, error } = await createQuotation({
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_email: customerEmail || null,
      pickup_location: pickup,
      drop_location: dropoff,
      trip_type: tripType,
      trip_date: tripDate,
      trip_time: body.travelTime ? String(body.travelTime) : null,
      return_date: body.returnDate ? String(body.returnDate) : null,
      passengers_count: Number.isFinite(passengers) && passengers >= 1 ? passengers : null,
      luggage_notes: body.notes ? String(body.notes).slice(0, 500) : null,
      vehicle_type_requested: vehicleType,
      source: "website",
    });

    if (error || !row) {
      console.error("createQuotation failed:", error);
      return NextResponse.json({ error: "Could not save your request. Please try again or contact us on WhatsApp." }, { status: 500 });
    }

    // Central Lead Inbox at submit time (never throws; idempotent on the quotation id).
    const captured = await captureLead({
      source: "website_request", externalKey: `quotation:${row.id}`, quotationId: row.id,
      name: customerName, phone: customerPhone, email: customerEmail || null, pickup, dropoff,
      tripDate, tripTime: body.travelTime ? String(body.travelTime) : null, tripType,
      passengers: Number.isFinite(passengers) && passengers >= 1 ? passengers : null,
      vehicle: vehicleType, notes: `Quote request ${row.quote_reference ?? ""}${body.notes ? ` | ${String(body.notes).slice(0, 500)}` : ""}`,
    });

    // Notifications — best-effort, never fail the request
    const emailData = {
      quoteReference: row.quote_reference ?? "",
      customerName,
      customerPhone,
      customerEmail,
      pickup,
      dropoff,
      tripDate,
      tripTime: body.travelTime ? String(body.travelTime) : null,
      passengers: Number.isFinite(passengers) && passengers >= 1 ? passengers : null,
    };
    const adminMail = leadAlertEmail({
      leadId: captured.id, kind: "Quote form", ref: row.quote_reference, name: customerName, phone: customerPhone, email: customerEmail || null, pickup, dropoff, tripDate,
      tripTime: emailData.tripTime, vehicle: vehicleType, passengers: emailData.passengers, extra: [["Trip type", tripType.replace(/_/g, " ")]], message: body.notes ? String(body.notes).slice(0, 500) : null,
    });
    const sends = [
      sendEmail(adminEmail, adminMail.subject, adminMail.html, {
        failureContext: { channel: "quotation_admin_email", bookingRef: row.quote_reference },
      }).then((id) => {
        if (!id) console.error(`Admin notification email failed to send for ${row.quote_reference}`);
      }),
    ];
    if (emailData.customerEmail) {
      const clientMail = clientQuotationEmail(emailData);
      sends.push(
        sendEmail(emailData.customerEmail, clientMail.subject, clientMail.html, {
          failureContext: { channel: "quotation_customer_email", bookingRef: row.quote_reference },
        }).then((id) => {
          if (!id) console.error(`Customer confirmation email failed to send for ${row.quote_reference}`);
        })
      );
    }
    const results = await Promise.allSettled(sends);
    results.forEach((r) => {
      if (r.status === "rejected") {
        recordNotificationFailure({
          channel: "quotation_email",
          bookingRef: row.quote_reference,
          error: String(r.reason),
        }).catch(() => {});
      }
    });

    return NextResponse.json(
      { success: true, quoteReference: row.quote_reference, id: row.id },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
}

// Admin: list quotations (needs SUPABASE_SERVICE_ROLE_KEY + admin session)
export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  const role = (session?.user as { role?: string } | undefined)?.role;
  if (role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const filters: QuotationFilters = {
    status: (searchParams.get("status") as QuotationFilters["status"]) ?? undefined,
    search: searchParams.get("search") ?? undefined,
    page: Number(searchParams.get("page")) || 1,
    limit: Number(searchParams.get("limit")) || 25,
  };
  const { rows, total, error } = await listQuotations(filters);
  if (error) return NextResponse.json({ error }, { status: 500 });
  return NextResponse.json({ rows, total });
}
