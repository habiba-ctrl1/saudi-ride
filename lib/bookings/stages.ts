/**
 * Single source of truth for the admin Bookings page: which tab/card maps to
 * which database query, and how a booking is labelled + coloured.
 *
 * The schema has ONE status enum (PENDING / CONFIRMED / DRIVER_ASSIGNED /
 * IN_PROGRESS / COMPLETED / CANCELLED / REFUNDED / NO_SHOW). "New", "Quoted",
 * "Pending Confirmation" and "Upcoming" are derived from real fields
 * (totalPrice, quotationRef, pickupDateTime), never stored separately.
 */
import type { Prisma } from "@prisma/client";

export type BookingStatus =
  | "PENDING" | "CONFIRMED" | "DRIVER_ASSIGNED" | "IN_PROGRESS"
  | "COMPLETED" | "CANCELLED" | "REFUNDED" | "NO_SHOW";

export type StageKey =
  | "all" | "new" | "quoted" | "pending_confirmation" | "confirmed"
  | "upcoming" | "in_progress" | "completed" | "cancelled" | "no_show";

export const STAGE_TABS: Array<{ key: StageKey; label: string }> = [
  { key: "all", label: "All Bookings" },
  { key: "new", label: "New Requests" },
  { key: "quoted", label: "Quoted" },
  { key: "pending_confirmation", label: "Pending Confirmation" },
  { key: "confirmed", label: "Confirmed" },
  { key: "upcoming", label: "Upcoming Trips" },
  { key: "in_progress", label: "In Progress" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
  { key: "no_show", label: "No Show" },
];

// Old bookmarked URLs (?stage=pending / quote_sent) keep working.
const STAGE_ALIASES: Record<string, StageKey> = { pending: "new", quote_sent: "pending_confirmation" };

export function normalizeStage(raw: string | null | undefined): StageKey {
  if (!raw) return "all";
  const k = STAGE_ALIASES[raw] ?? raw;
  return STAGE_TABS.some((t) => t.key === k) ? (k as StageKey) : "all";
}

/**
 * Stage definitions (PENDING is split into three non-overlapping groups):
 *  - new                  : PENDING, no price yet, no quotation document
 *  - quoted               : PENDING, price agreed/given, no quotation document yet
 *  - pending_confirmation : PENDING, formal quotation sent, customer has not confirmed
 *  - confirmed            : CONFIRMED or DRIVER_ASSIGNED (any date)
 *  - upcoming             : confirmed/driver-assigned AND pickup is still in the future
 *                           (a subset of "confirmed", shown as its own tab)
 */
export function stageWhere(stage: StageKey, now = new Date()): Prisma.BookingWhereInput {
  switch (stage) {
    case "new": return { status: "PENDING", quotationRef: null, totalPrice: { lte: 0 } };
    case "quoted": return { status: "PENDING", quotationRef: null, totalPrice: { gt: 0 } };
    case "pending_confirmation": return { status: "PENDING", quotationRef: { not: null } };
    case "confirmed": return { status: { in: ["CONFIRMED", "DRIVER_ASSIGNED"] } };
    case "upcoming": return { status: { in: ["CONFIRMED", "DRIVER_ASSIGNED"] }, pickupDateTime: { gte: now } };
    case "in_progress": return { status: "IN_PROGRESS" };
    case "completed": return { status: "COMPLETED" };
    case "cancelled": return { status: { in: ["CANCELLED", "REFUNDED"] } };
    case "no_show": return { status: "NO_SHOW" };
    default: return {};
  }
}

export type DisplayKey =
  | "new" | "quoted" | "pending" | "confirmed" | "upcoming"
  | "in_progress" | "completed" | "cancelled" | "no_show";

export const DISPLAY_META: Record<DisplayKey, { label: string; badge: string; dot: string; calendar: string }> = {
  new:         { label: "New",                  badge: "bg-blue-50 text-blue-700 border-blue-200",         dot: "bg-blue-500",    calendar: "bg-blue-100 text-blue-800 border-blue-300" },
  quoted:      { label: "Quoted",               badge: "bg-purple-50 text-purple-700 border-purple-200",   dot: "bg-purple-500",  calendar: "bg-purple-100 text-purple-800 border-purple-300" },
  pending:     { label: "Pending Confirmation", badge: "bg-orange-50 text-orange-700 border-orange-200",   dot: "bg-orange-500",  calendar: "bg-orange-100 text-orange-800 border-orange-300" },
  confirmed:   { label: "Confirmed",            badge: "bg-green-50 text-green-700 border-green-200",      dot: "bg-green-500",   calendar: "bg-green-100 text-green-800 border-green-300" },
  upcoming:    { label: "Upcoming",             badge: "bg-teal-50 text-teal-700 border-teal-200",         dot: "bg-teal-500",    calendar: "bg-teal-100 text-teal-800 border-teal-300" },
  in_progress: { label: "In Progress",          badge: "bg-indigo-50 text-indigo-700 border-indigo-200",   dot: "bg-indigo-500",  calendar: "bg-indigo-100 text-indigo-800 border-indigo-300" },
  completed:   { label: "Completed",            badge: "bg-emerald-100 text-emerald-900 border-emerald-300", dot: "bg-emerald-800", calendar: "bg-emerald-200 text-emerald-900 border-emerald-400" },
  cancelled:   { label: "Cancelled",            badge: "bg-red-50 text-red-700 border-red-200",            dot: "bg-red-500",     calendar: "bg-red-100 text-red-800 border-red-300" },
  no_show:     { label: "No Show",              badge: "bg-slate-100 text-slate-600 border-slate-300",     dot: "bg-slate-400",   calendar: "bg-slate-200 text-slate-700 border-slate-300" },
};

export function displayKey(b: {
  status: BookingStatus; totalPrice: number; quotationRef: string | null; pickupDateTime: string | Date;
}, now = Date.now()): DisplayKey {
  switch (b.status) {
    case "PENDING":
      if (b.quotationRef) return "pending";
      return b.totalPrice > 0 ? "quoted" : "new";
    case "CONFIRMED":
    case "DRIVER_ASSIGNED":
      return new Date(b.pickupDateTime).getTime() >= now ? "upcoming" : "confirmed";
    case "IN_PROGRESS": return "in_progress";
    case "COMPLETED": return "completed";
    case "CANCELLED":
    case "REFUNDED": return "cancelled";
    case "NO_SHOW": return "no_show";
  }
}

/** Statuses an admin may set directly. New/Quoted are derived, so they are not listed. */
export const SETTABLE_STATUSES: Array<{ value: BookingStatus; label: string }> = [
  { value: "PENDING", label: "Pending" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "DRIVER_ASSIGNED", label: "Driver assigned" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "NO_SHOW", label: "No show" },
  { value: "REFUNDED", label: "Refunded" },
];

export const STATUS_LABEL: Record<BookingStatus, string> = {
  PENDING: "Pending", CONFIRMED: "Confirmed", DRIVER_ASSIGNED: "Driver assigned",
  IN_PROGRESS: "In progress", COMPLETED: "Completed", CANCELLED: "Cancelled",
  REFUNDED: "Refunded", NO_SHOW: "No show",
};

export const PAYMENT_STATUS_META: Record<string, { label: string; badge: string }> = {
  UNPAID: { label: "Unpaid", badge: "bg-amber-50 text-amber-700 border-amber-200" },
  PAID: { label: "Paid", badge: "bg-green-50 text-green-700 border-green-200" },
  REFUNDED: { label: "Refunded", badge: "bg-red-50 text-red-700 border-red-200" },
  PARTIALLY_REFUNDED: { label: "Part refunded", badge: "bg-orange-50 text-orange-700 border-orange-200" },
};

export const SORT_OPTIONS: Array<{ key: string; label: string }> = [
  { key: "pickup", label: "Travel date" },
  { key: "created", label: "Date created" },
  { key: "amount", label: "Amount" },
  { key: "customer", label: "Customer" },
  { key: "status", label: "Status" },
];

export function orderByFor(sort: string | undefined, dir: string | undefined): Prisma.BookingOrderByWithRelationInput[] {
  const d: "asc" | "desc" = dir === "asc" ? "asc" : "desc";
  switch (sort) {
    case "created": return [{ createdAt: d }];
    case "amount": return [{ totalPrice: d }, { createdAt: "desc" }];
    case "customer": return [{ customerName: d }];
    case "status": return [{ status: d }, { pickupDateTime: "asc" }];
    case "pickup": return [{ pickupDateTime: d }];
    default: return [{ createdAt: "desc" }];
  }
}
