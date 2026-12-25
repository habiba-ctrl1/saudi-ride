import { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { BookingsClient } from "./BookingsClient";
import { STAGE_TABS, normalizeStage, stageWhere, orderByFor, type StageKey } from "@/lib/bookings/stages";

export const metadata: Metadata = {
  title: "Bookings | Admin Dashboard",
};

export const dynamic = "force-dynamic";

const LIMIT = 25;
const CALENDAR_CAP = 600;
const VALID_STATUS = ["PENDING", "CONFIRMED", "DRIVER_ASSIGNED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "REFUNDED", "NO_SHOW"];

// Dates typed in the filter are Saudi calendar days.
function ksaDayStart(d: string) { return new Date(`${d}T00:00:00+03:00`); }
function ksaDayEnd(d: string) { return new Date(`${d}T23:59:59.999+03:00`); }
const isDay = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const now = new Date();
  const page = sp.page ? Math.max(1, Number(sp.page) || 1) : 1;
  const stage = normalizeStage(sp.stage);
  const search = sp.search?.trim() || undefined;
  const view = sp.view === "calendar" ? "calendar" : "list";
  const from = isDay(sp.from) ? sp.from : undefined;
  const to = isDay(sp.to) ? sp.to : undefined;
  const vehicleId = sp.vehicle || undefined;
  const statusFilter = sp.status && VALID_STATUS.includes(sp.status) ? sp.status : undefined;
  const sort = sp.sort || "created";
  const dir = sp.dir === "asc" ? "asc" : "desc";

  // Calendar month (YYYY-MM), default = current month in KSA.
  const nowKsa = new Date(now.getTime() + 3 * 3600_000);
  const monthStr = sp.month && /^\d{4}-\d{2}$/.test(sp.month)
    ? sp.month
    : `${nowKsa.getUTCFullYear()}-${String(nowKsa.getUTCMonth() + 1).padStart(2, "0")}`;
  const [my, mm] = monthStr.split("-").map(Number);
  const monthStart = new Date(`${monthStr}-01T00:00:00+03:00`);
  const nextMonthStr = mm === 12 ? `${my + 1}-01` : `${my}-${String(mm + 1).padStart(2, "0")}`;
  const monthEnd = new Date(`${nextMonthStr}-01T00:00:00+03:00`);

  const and: Prisma.BookingWhereInput[] = [stageWhere(stage, now)];
  if (search) {
    and.push({
      OR: [
        { customerName: { contains: search, mode: "insensitive" } },
        { customerPhone: { contains: search } },
        { customerEmail: { contains: search, mode: "insensitive" } },
        { bookingRef: { contains: search, mode: "insensitive" } },
      ],
    });
  }
  if (vehicleId) and.push({ vehicleId });
  if (statusFilter) and.push({ status: statusFilter as Prisma.BookingWhereInput["status"] });
  if (view === "calendar") {
    and.push({ pickupDateTime: { gte: monthStart, lt: monthEnd } });
  } else if (from || to) {
    and.push({
      pickupDateTime: {
        ...(from ? { gte: ksaDayStart(from) } : {}),
        ...(to ? { lte: ksaDayEnd(to) } : {}),
      },
    });
  }
  const whereClause: Prisma.BookingWhereInput = { AND: and };

  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const urgentWhere: Prisma.BookingWhereInput = {
    status: "PENDING",
    totalPrice: 0,
    isTest: false,
    pickupDateTime: { lt: in24h },
  };

  const stageKeys = STAGE_TABS.map((t) => t.key);

  const [
    total,
    bookings,
    vehicles,
    drivers,
    urgentBookings,
    ...stageCountList
  ] = await Promise.all([
    prisma.booking.count({ where: whereClause }),
    prisma.booking.findMany({
      where: whereClause,
      include: { vehicle: { select: { id: true, name: true, type: true } } },
      orderBy: view === "calendar" ? [{ pickupDateTime: "asc" }] : orderByFor(sort, dir),
      skip: view === "calendar" ? 0 : (page - 1) * LIMIT,
      take: view === "calendar" ? CALENDAR_CAP : LIMIT,
    }),
    prisma.vehicle.findMany({ select: { id: true, name: true, type: true, available: true }, orderBy: { name: "asc" } }),
    prisma.driver.findMany({
      where: { status: { not: "SUSPENDED" } },
      select: { id: true, user: { select: { name: true, phone: true } } },
    }),
    prisma.booking.findMany({
      where: urgentWhere,
      select: { id: true, bookingRef: true, customerName: true, customerPhone: true, pickupDateTime: true },
      orderBy: { pickupDateTime: "asc" },
    }),
    // Real database counts for every tab / stat card (independent of the current filters).
    ...stageKeys.map((k: StageKey) => prisma.booking.count({ where: stageWhere(k, now) })),
  ]);

  const stageCounts: Record<string, number> = {};
  stageKeys.forEach((k, i) => { stageCounts[k] = stageCountList[i] as number; });

  return (
    <BookingsClient
      bookings={bookings.map((b) => ({
        id: b.id,
        bookingRef: b.bookingRef,
        status: b.status,
        serviceType: b.serviceType,
        pickupLocation: b.pickupLocation,
        dropoffLocation: b.dropoffLocation,
        pickupDateTime: b.pickupDateTime.toISOString(),
        returnDateTime: b.returnDateTime?.toISOString() ?? null,
        isRoundTrip: b.isRoundTrip,
        passengers: b.passengers,
        totalPrice: b.totalPrice,
        currency: b.currency,
        paymentStatus: b.paymentStatus,
        paymentMethod: b.paymentMethod,
        customerName: b.customerName,
        customerPhone: b.customerPhone,
        customerEmail: b.customerEmail,
        notes: b.notes,
        flightNumber: b.flightNumber,
        driverId: b.driverId,
        driverName: b.driverName,
        driverPhone: b.driverPhone,
        vehicleId: b.vehicleId,
        vehicleName: b.vehicle.name,
        vehicleType: b.vehicle.type,
        cancellationReason: b.cancellationReason,
        createdAt: b.createdAt.toISOString(),
        isTest: b.isTest,
        quotationId: b.quotationId,
        quotationRef: b.quotationRef,
        isUrgent: b.status === "PENDING" && b.totalPrice === 0 && !b.isTest && b.pickupDateTime.getTime() < in24h.getTime(),
      }))}
      total={total}
      page={page}
      limit={LIMIT}
      view={view}
      month={monthStr}
      calendarCapped={view === "calendar" && total > CALENDAR_CAP}
      vehicles={vehicles.map((v) => ({ id: v.id, name: v.name, type: v.type, available: v.available }))}
      drivers={drivers.map((d) => ({ id: d.id, name: d.user.name ?? "Unnamed driver", phone: d.user.phone ?? "" }))}
      urgentBookings={urgentBookings.map((b) => ({
        id: b.id,
        bookingRef: b.bookingRef,
        customerName: b.customerName,
        customerPhone: b.customerPhone,
        pickupDateTime: b.pickupDateTime.toISOString(),
      }))}
      stageCounts={stageCounts}
      nowIso={now.toISOString()}
    />
  );
}
