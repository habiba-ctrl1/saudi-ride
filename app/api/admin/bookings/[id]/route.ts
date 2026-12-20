import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { BookingStatus, PaymentStatus, Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { isEmailedBookingStatus, sendBookingStatusEmail } from "@/lib/email/booking-status";
import { recordStatusChange } from "@/lib/bookings/history";

const BOOKING_STATUSES: BookingStatus[] = [
  "PENDING",
  "CONFIRMED",
  "DRIVER_ASSIGNED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "REFUNDED",
  "NO_SHOW",
];

const PAYMENT_STATUSES: PaymentStatus[] = ["UNPAID", "PAID", "REFUNDED", "PARTIALLY_REFUNDED"];

// GET /api/admin/bookings/[id] — full detail + status timeline for the drawer.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
    const { id } = await params;
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        vehicle: { select: { id: true, name: true, type: true, capacity: true, luggage: true, make: true, model: true, plateNumber: true } },
        driver: { select: { id: true, user: { select: { name: true, phone: true } } } },
        payment: { select: { amount: true, status: true, paymentMethod: true, paidAt: true } },
        statusHistory: { orderBy: { createdAt: "desc" } },
      },
    });
    if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    return NextResponse.json({ success: true, booking });
  } catch (error) {
    console.error("Admin booking detail error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

    const { id } = await params;
    const body = await request.json();

    const {
      status,
      driverName,
      driverPhone,
      notes,
      totalPrice,
      paymentStatus,
      paymentMethod,
      pickupLocation,
      dropoffLocation,
      pickupDateTime,
      returnDateTime,
      passengers,
      flightNumber,
      isTest,
      notifyCustomer,
      statusNote,
      cancellationReason,
      customerName,
      customerPhone,
      customerEmail,
      vehicleId,
    } = body;

    if (status !== undefined && !BOOKING_STATUSES.includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    if (paymentStatus !== undefined && !PAYMENT_STATUSES.includes(paymentStatus)) {
      return NextResponse.json({ error: "Invalid paymentStatus" }, { status: 400 });
    }

    // Verify booking exists
    const booking = await prisma.booking.findUnique({
      where: { id }
    });

    if (!booking) {
      return NextResponse.json(
        { error: "Booking not found" },
        { status: 404 }
      );
    }

    // Build strong dynamic update object
    const updateData: Prisma.BookingUpdateInput = {};

    if (status !== undefined) {
      updateData.status = status as BookingStatus;
      if (status === "COMPLETED" && !booking.completedAt) {
        updateData.completedAt = new Date();
      }
      if (status === "CANCELLED" && status !== booking.status) {
        updateData.cancelledAt = new Date();
        if (typeof cancellationReason === "string" && cancellationReason.trim()) {
          updateData.cancellationReason = cancellationReason.trim();
        }
      }
    }
    if (typeof customerName === "string" && customerName.trim()) updateData.customerName = customerName.trim();
    if (typeof customerPhone === "string" && customerPhone.trim()) updateData.customerPhone = customerPhone.trim();
    if (customerEmail !== undefined) updateData.customerEmail = customerEmail ? String(customerEmail).trim() : null;
    if (typeof vehicleId === "string" && vehicleId && vehicleId !== booking.vehicleId) {
      const v = await prisma.vehicle.findUnique({ where: { id: vehicleId }, select: { id: true } });
      if (!v) return NextResponse.json({ error: "Vehicle not found" }, { status: 400 });
      updateData.vehicle = { connect: { id: vehicleId } };
    }
    if (driverName !== undefined) updateData.driverName = driverName;
    if (driverPhone !== undefined) updateData.driverPhone = driverPhone;
    if (notes !== undefined) updateData.notes = notes;
    if (totalPrice !== undefined) updateData.totalPrice = Number(totalPrice);
    if (paymentStatus !== undefined) updateData.paymentStatus = paymentStatus as PaymentStatus;
    if (paymentMethod !== undefined) updateData.paymentMethod = paymentMethod;
    if (pickupLocation !== undefined) updateData.pickupLocation = pickupLocation;
    if (dropoffLocation !== undefined) updateData.dropoffLocation = dropoffLocation;
    if (pickupDateTime !== undefined) updateData.pickupDateTime = new Date(pickupDateTime);
    if (returnDateTime !== undefined) updateData.returnDateTime = returnDateTime ? new Date(returnDateTime) : null;
    if (passengers !== undefined) updateData.passengers = Number(passengers);
    if (flightNumber !== undefined) updateData.flightNumber = flightNumber;
    if (isTest !== undefined) updateData.isTest = Boolean(isTest);

    const updated = await prisma.booking.update({
      where: { id },
      data: updateData,
      include: { vehicle: true }
    });

    if (status !== undefined && status !== booking.status) {
      await recordStatusChange({
        bookingId: id,
        from: booking.status,
        to: status,
        note: statusNote ?? cancellationReason ?? null,
        changedBy: auth.email,
      });
    }

    // Email the customer when the status actually changed to a customer-facing
    // one. Opt-out via notifyCustomer:false. The DB write already succeeded, so a
    // failed send is reported back, never thrown.
    let email: { sent: boolean; to?: string; error?: string } = { sent: false };
    if (
      status !== undefined &&
      status !== booking.status &&
      notifyCustomer !== false &&
      isEmailedBookingStatus(status)
    ) {
      if (!updated.customerEmail) {
        email = { sent: false, error: "No customer email on this booking" };
      } else {
        const result = await sendBookingStatusEmail({
          bookingRef: updated.bookingRef,
          customerName: updated.customerName,
          customerPhone: updated.customerPhone,
          customerEmail: updated.customerEmail,
          pickupLocation: updated.pickupLocation,
          dropoffLocation: updated.dropoffLocation,
          pickupDateTime: updated.pickupDateTime,
          passengers: updated.passengers,
          vehicleName: updated.vehicle?.name ?? null,
          totalPrice: updated.totalPrice,
          currency: updated.currency,
          paymentMethod: updated.paymentMethod,
          driverName: updated.driverName,
          driverPhone: updated.driverPhone,
          status,
        });
        email = result.ok ? { sent: true, to: updated.customerEmail } : { sent: false, error: result.error };
      }
    }

    return NextResponse.json({
      success: true,
      message: "Booking updated successfully",
      booking: updated,
      email
    });

  } catch (error) {
    console.error("Admin booking update error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/bookings/[id] — only ever allowed for bookings explicitly
// marked isTest=true. This check is enforced here, server-side, regardless of
// what the calling UI shows — the client is never trusted for this decision.
// There is deliberately no bulk/"delete all" variant.
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

    const { id } = await params;
    const booking = await prisma.booking.findUnique({ where: { id } });
    if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    if (!booking.isTest) {
      return NextResponse.json(
        { error: "Only bookings marked as TEST can be deleted here." },
        { status: 403 }
      );
    }

    await prisma.booking.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Admin booking delete error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
