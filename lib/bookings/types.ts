import type { BookingStatus } from "./stages";

export type BookingRow = {
  id: string;
  bookingRef: string;
  status: BookingStatus;
  serviceType: string | null;
  pickupLocation: string;
  dropoffLocation: string;
  pickupDateTime: string;
  returnDateTime: string | null;
  isRoundTrip: boolean;
  passengers: number;
  totalPrice: number;
  currency: string;
  paymentStatus: string;
  paymentMethod: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  notes: string | null;
  flightNumber: string | null;
  driverId: string | null;
  driverName: string | null;
  driverPhone: string | null;
  vehicleId: string;
  vehicleName: string;
  vehicleType: string;
  cancellationReason: string | null;
  createdAt: string;
  isTest: boolean;
  quotationId: string | null;
  quotationRef: string | null;
  isUrgent: boolean;
};

export type VehicleOpt = { id: string; name: string; type: string; available: boolean };
export type DriverOpt = { id: string; name: string; phone: string };

const KSA = "Asia/Riyadh";
export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: KSA, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true });
export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { timeZone: KSA, day: "2-digit", month: "short", year: "numeric" });
export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", { timeZone: KSA, hour: "2-digit", minute: "2-digit", hour12: true });
/** YYYY-MM-DD of an instant in Saudi time. */
export const ksaDayKey = (iso: string | Date) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: KSA });
/** value for <input type="datetime-local"> in Saudi time. */
export const toKsaInput = (iso: string) => new Date(new Date(iso).getTime() + 3 * 3600_000).toISOString().slice(0, 16);
export const fromKsaInput = (v: string) => new Date(`${v}:00+03:00`).toISOString();
export const waLink = (phone: string, text?: string) =>
  `https://wa.me/${phone.replace(/[^0-9]/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
