"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import {
  CalendarClock, CalendarDays, ChevronLeft, ChevronRight, ChevronDown, Search, List, Siren, X,
  ClipboardList, Hourglass, CheckCircle2, Plane, BadgeCheck, XCircle, ArrowUp, ArrowDown, Loader2,
  FlaskConical, MessageCircle, ArrowRight,
} from "lucide-react";
import { NewBookingForm } from "./NewBookingForm";
import { BookingDrawer } from "./BookingDrawer";
import { BookingCalendar } from "./BookingCalendar";
import {
  DISPLAY_META, PAYMENT_STATUS_META, SETTABLE_STATUSES, SORT_OPTIONS, STAGE_TABS, displayKey, normalizeStage,
  type BookingStatus, type StageKey,
} from "@/lib/bookings/stages";
import {
  fmtDate, fmtTime, waLink, type BookingRow, type DriverOpt, type VehicleOpt,
} from "@/lib/bookings/types";

export type { BookingRow };

type UrgentBooking = { id: string; bookingRef: string; customerName: string; customerPhone: string; pickupDateTime: string };

const CARD_STAGES: Array<{ key: StageKey; label: string; icon: typeof ClipboardList; tone: string }> = [
  { key: "all", label: "Total Bookings", icon: ClipboardList, tone: "bg-[#0f2447]/10 text-[#0f2447]" },
  { key: "pending_confirmation", label: "Pending Confirmation", icon: Hourglass, tone: "bg-orange-100 text-orange-700" },
  { key: "confirmed", label: "Confirmed", icon: CheckCircle2, tone: "bg-green-100 text-green-700" },
  { key: "upcoming", label: "Upcoming Trips", icon: Plane, tone: "bg-teal-100 text-teal-700" },
  { key: "completed", label: "Completed", icon: BadgeCheck, tone: "bg-emerald-100 text-emerald-900" },
  { key: "cancelled", label: "Cancelled", icon: XCircle, tone: "bg-red-100 text-red-700" },
];

const field = "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#0f2447] focus:ring-2 focus:ring-[#0f2447]/10";

export function BookingsClient({
  bookings, total, page, limit, view, month, calendarCapped, vehicles, drivers, urgentBookings, stageCounts, nowIso,
}: {
  bookings: BookingRow[];
  total: number;
  page: number;
  limit: number;
  view: "list" | "calendar";
  month: string;
  calendarCapped: boolean;
  vehicles: VehicleOpt[];
  drivers: DriverOpt[];
  urgentBookings: UrgentBooking[];
  stageCounts: Record<string, number>;
  nowIso: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [openId, setOpenId] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [searchDraft, setSearchDraft] = useState(searchParams.get("search") ?? "");
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const activeStage = normalizeStage(searchParams.get("stage"));
  const sort = searchParams.get("sort") ?? "created";
  const dir = searchParams.get("dir") === "asc" ? "asc" : "desc";
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";
  const vehicleFilter = searchParams.get("vehicle") ?? "";
  const statusFilter = searchParams.get("status") ?? "";
  const hasFilters = !!(searchParams.get("search") || from || to || vehicleFilter || statusFilter || activeStage !== "all");
  // Keep the drawer open even if a status change moves the booking out of the current tab/filter.
  const lastOpen = useRef<BookingRow | null>(null);
  const found = useMemo(() => bookings.find((b) => b.id === openId) ?? null, [bookings, openId]);
  if (found) lastOpen.current = found;
  const openBooking = found ?? (openId && lastOpen.current?.id === openId ? lastOpen.current : null);
  const now = new Date(nowIso).getTime();

  function setParams(changes: Record<string, string | null>, keepPage = false) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) params.set(k, v); else params.delete(k);
    }
    if (!keepPage) params.delete("page");
    router.push(`${pathname}${params.toString() ? `?${params.toString()}` : ""}`);
  }

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 4000); return () => clearTimeout(t); }, [toast]);
  useEffect(() => {
    if (!menuId) return;
    const close = () => setMenuId(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [menuId]);

  // Quick status change from the table. Never emails the customer (use the drawer for that).
  async function quickStatus(b: BookingRow, status: BookingStatus) {
    setMenuId(null);
    if (status === b.status) return;
    if (status === "CANCELLED" && !confirm(`Cancel booking ${b.bookingRef}? It stays in the system as Cancelled.`)) return;
    setRowBusy(b.id);
    try {
      const r = await fetch(`/api/admin/bookings/${b.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, notifyCustomer: false, statusNote: "Changed from bookings table" }),
      });
      const d = await r.json();
      if (!r.ok) setToast({ ok: false, text: d.error || "Status update failed" });
      else { setToast({ ok: true, text: `${b.bookingRef} updated. No customer email sent.` }); router.refresh(); }
    } catch { setToast({ ok: false, text: "Network error" }); }
    finally { setRowBusy(null); }
  }

  function SortHead({ k, children, className = "" }: { k: string; children: React.ReactNode; className?: string }) {
    const active = sort === k;
    return (
      <th className={`px-4 py-3 font-semibold ${className}`}>
        <button onClick={() => setParams({ sort: k, dir: active && dir === "desc" ? "asc" : "desc" })} className={`inline-flex items-center gap-1 uppercase tracking-wide ${active ? "text-[#0f2447]" : "hover:text-slate-800"}`}>
          {children}
          {active && (dir === "desc" ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}
        </button>
      </th>
    );
  }

  function StatusBadge({ b }: { b: BookingRow }) {
    const k = displayKey(b, now);
    const meta = DISPLAY_META[k];
    const busy = rowBusy === b.id;
    return (
      <div className="relative inline-block" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={() => setMenuId(menuId === b.id ? null : b.id)}
          disabled={busy}
          title="Change status"
          className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold transition hover:shadow-sm ${meta.badge}`}
        >
          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />}
          {meta.label}
          <ChevronDown className="h-3 w-3 opacity-60" />
        </button>
        {menuId === b.id && (
          <div className="absolute left-0 z-30 mt-1 w-48 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
            {SETTABLE_STATUSES.map((s) => (
              <button key={s.value} onClick={() => quickStatus(b, s.value)} className={`flex w-full items-center rounded-lg px-3 py-2 text-left text-xs hover:bg-slate-50 ${s.value === b.status ? "font-bold text-[#0f2447]" : "text-slate-700"}`}>
                {s.label}
              </button>
            ))}
            <p className="border-t border-slate-100 px-3 py-1.5 text-[10px] text-slate-400">No email sent from here. Use the drawer to notify the customer.</p>
          </div>
        )}
      </div>
    );
  }

  const PayBadge = ({ s }: { s: string }) => {
    const m = PAYMENT_STATUS_META[s] ?? PAYMENT_STATUS_META.UNPAID;
    return <span className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${m.badge}`}>{m.label}</span>;
  };
  const amount = (b: BookingRow) => b.totalPrice > 0
    ? <span className="font-semibold text-slate-900">{b.currency} {b.totalPrice.toLocaleString()}</span>
    : <span className="text-xs text-amber-700">Not set</span>;

  return (
    <div className="space-y-5">
      {/* ─── HEADER ─────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-[#0f2447] p-2.5 text-white"><CalendarClock className="h-5 w-5" /></span>
          <div>
            <h1 className="text-xl font-bold text-[#0f2447]">Bookings</h1>
            <p className="mt-0.5 text-xs text-slate-500">Track every reservation from request to completion.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            <button onClick={() => setParams({ view: null })} className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${view === "list" ? "bg-[#0f2447] text-white" : "text-slate-600 hover:bg-slate-50"}`}><List className="h-3.5 w-3.5" /> List</button>
            <button onClick={() => setParams({ view: "calendar" })} className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${view === "calendar" ? "bg-[#0f2447] text-white" : "text-slate-600 hover:bg-slate-50"}`}><CalendarDays className="h-3.5 w-3.5" /> Calendar</button>
          </div>
          <NewBookingForm vehicles={vehicles.filter((v) => v.available)} />
        </div>
      </div>

      {/* ─── URGENT ─────────────────────────────────────────────── */}
      {urgentBookings.length > 0 && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
          <div className="flex items-center gap-2 text-red-800">
            <Siren className="h-4 w-4 animate-pulse" />
            <h2 className="text-sm font-bold">{urgentBookings.length} booking{urgentBookings.length === 1 ? "" : "s"} need{urgentBookings.length === 1 ? "s" : ""} attention now</h2>
          </div>
          <p className="mt-1 text-xs text-red-700/80">No price set, and pickup is within 24 hours or already passed. Also re-alerted by email automatically.</p>
          <div className="mt-3 space-y-1.5">
            {urgentBookings.map((u) => {
              const overdue = new Date(u.pickupDateTime).getTime() < now;
              return (
                <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs">
                  <button onClick={() => setOpenId(u.id)} className="text-left">
                    <span className="font-mono font-bold text-red-700">{u.bookingRef}</span>
                    <span className="ml-2 text-slate-900">{u.customerName}</span>
                    <span className={`ml-2 font-semibold ${overdue ? "text-red-700" : "text-amber-700"}`}>{overdue ? "OVERDUE" : "soon"} · {fmtDate(u.pickupDateTime)} {fmtTime(u.pickupDateTime)}</span>
                  </button>
                  <a href={waLink(u.customerPhone)} target="_blank" rel="noopener noreferrer" className="font-semibold text-green-700 hover:underline">WhatsApp {u.customerPhone}</a>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ─── STAT CARDS (click = filter) ───────────────────────── */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {CARD_STAGES.map(({ key, label, icon: Icon, tone }) => {
          const active = activeStage === key;
          return (
            <button
              key={key}
              onClick={() => setParams({ stage: key === "all" ? null : key })}
              aria-pressed={active}
              className={`group rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${active ? "border-[#0f2447] ring-2 ring-[#0f2447]/15" : "border-slate-200"}`}
            >
              <span className={`inline-flex rounded-xl p-2 ${tone}`}><Icon className="h-4 w-4" /></span>
              <p className="mt-3 text-2xl font-bold tabular-nums text-[#0f2447]">{(stageCounts[key] ?? 0).toLocaleString()}</p>
              <p className="text-xs font-medium text-slate-500">{label}</p>
            </button>
          );
        })}
      </div>

      {/* ─── TABS ───────────────────────────────────────────────── */}
      <div className="-mx-1 overflow-x-auto px-1">
        <div className="flex min-w-max gap-1.5 border-b border-slate-200 pb-2">
          {STAGE_TABS.map((t) => {
            const active = activeStage === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setParams({ stage: t.key === "all" ? null : t.key })}
                className={`inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition ${active ? "bg-[#0f2447] text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"}`}
              >
                {t.label}
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"}`}>{stageCounts[t.key] ?? 0}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── FILTERS ────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={searchDraft}
              onChange={(e) => {
                const v = e.target.value; setSearchDraft(v);
                if (searchTimer.current) clearTimeout(searchTimer.current);
                searchTimer.current = setTimeout(() => setParams({ search: v.trim() || null }), 400);
              }}
              placeholder="Search name, phone, email, booking ID…"
              className={`${field} w-full pl-9`}
            />
          </div>
          <select value={statusFilter} onChange={(e) => setParams({ status: e.target.value || null })} className={field} aria-label="Status filter">
            <option value="">Any status</option>
            {SETTABLE_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <select value={vehicleFilter} onChange={(e) => setParams({ vehicle: e.target.value || null })} className={field} aria-label="Vehicle filter">
            <option value="">All vehicles</option>
            {vehicles.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
          {view === "list" ? (
            <>
              <label className="flex items-center gap-2 text-xs text-slate-500">From
                <input type="date" value={from} onChange={(e) => setParams({ from: e.target.value || null })} className={`${field} min-w-0 flex-1`} />
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-500">To
                <input type="date" value={to} min={from || undefined} onChange={(e) => setParams({ to: e.target.value || null })} className={`${field} min-w-0 flex-1`} />
              </label>
            </>
          ) : (
            <p className="flex items-center text-xs text-slate-500 lg:col-span-2">Calendar shows the month selected below; date range applies to list view.</p>
          )}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500">
            {view === "list"
              ? <>Showing <b className="text-slate-800">{bookings.length}</b> of <b className="text-slate-800">{total.toLocaleString()}</b> bookings</>
              : <><b className="text-slate-800">{total.toLocaleString()}</b> booking{total === 1 ? "" : "s"} this month</>}
            <span className="ml-1">· times in KSA</span>
          </p>
          <div className="flex items-center gap-2">
            {view === "list" && (
              <div className="flex items-center gap-1">
                <select value={sort} onChange={(e) => setParams({ sort: e.target.value })} className={`${field} py-1.5 text-xs`} aria-label="Sort by">
                  {SORT_OPTIONS.map((s) => <option key={s.key} value={s.key}>Sort: {s.label}</option>)}
                </select>
                <button onClick={() => setParams({ dir: dir === "desc" ? "asc" : "desc" })} aria-label="Toggle sort direction" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-[#0f2447]">
                  {dir === "desc" ? <ArrowDown className="h-3.5 w-3.5" /> : <ArrowUp className="h-3.5 w-3.5" />}
                </button>
              </div>
            )}
            {hasFilters && (
              <button onClick={() => { setSearchDraft(""); router.push(view === "calendar" ? `${pathname}?view=calendar&month=${month}` : pathname); }} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50">
                <X className="h-3.5 w-3.5" /> Clear filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ─── CALENDAR ───────────────────────────────────────────── */}
      {view === "calendar" && (
        <BookingCalendar bookings={bookings} month={month} onMonth={(m) => setParams({ month: m }, true)} onOpen={setOpenId} capped={calendarCapped} />
      )}

      {/* ─── LIST ───────────────────────────────────────────────── */}
      {view === "list" && (
        <>
          {bookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-14 text-center">
              <p className="text-sm font-semibold text-slate-700">No bookings match these filters.</p>
              <p className="mt-1 text-xs text-slate-500">Try a different tab or clear the filters.</p>
            </div>
          ) : (
            <>
              {/* desktop table */}
              <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1180px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                        <th className="px-4 py-3 font-semibold uppercase tracking-wide">Booking ID</th>
                        <SortHead k="customer">Customer</SortHead>
                        <th className="px-4 py-3 font-semibold uppercase tracking-wide">Phone / WhatsApp</th>
                        <th className="px-4 py-3 font-semibold uppercase tracking-wide">Pickup</th>
                        <th className="px-4 py-3 font-semibold uppercase tracking-wide">Destination</th>
                        <SortHead k="pickup">Travel date &amp; time</SortHead>
                        <th className="px-4 py-3 font-semibold uppercase tracking-wide">Vehicle</th>
                        <th className="px-4 py-3 text-center font-semibold uppercase tracking-wide">Pax</th>
                        <SortHead k="amount">Amount</SortHead>
                        <th className="px-4 py-3 font-semibold uppercase tracking-wide">Payment</th>
                        <SortHead k="status">Status</SortHead>
                        <th className="px-4 py-3 text-right font-semibold uppercase tracking-wide">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bookings.map((b) => (
                        <tr key={b.id} onClick={() => setOpenId(b.id)} className={`cursor-pointer transition-colors hover:bg-[#0f2447]/[0.03] ${b.isUrgent ? "bg-red-50/60" : ""} ${b.isTest ? "opacity-70" : ""}`}>
                          <td className="px-4 py-3">
                            <span className="font-mono text-xs font-bold text-[#0f2447]">{b.bookingRef}</span>
                            <div className="mt-0.5 flex gap-1.5">
                              {b.isUrgent && <span className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase text-red-700"><Siren className="h-2.5 w-2.5" />Urgent</span>}
                              {b.isTest && <span className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase text-slate-500"><FlaskConical className="h-2.5 w-2.5" />Test</span>}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm font-medium text-slate-900">{b.customerName}</td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            <a href={waLink(b.customerPhone)} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 hover:text-green-700 hover:underline">
                              <MessageCircle className="h-3 w-3 text-green-600" />{b.customerPhone}
                            </a>
                          </td>
                          <td className="max-w-[170px] truncate px-4 py-3 text-xs text-slate-700" title={b.pickupLocation}>{b.pickupLocation}</td>
                          <td className="max-w-[170px] truncate px-4 py-3 text-xs text-slate-700" title={b.dropoffLocation}>{b.dropoffLocation}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">{fmtDate(b.pickupDateTime)}<br /><span className="text-slate-500">{fmtTime(b.pickupDateTime)}</span></td>
                          <td className="px-4 py-3 text-xs text-slate-700">{b.vehicleName}</td>
                          <td className="px-4 py-3 text-center text-sm text-slate-700">{b.passengers}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-sm">{amount(b)}</td>
                          <td className="px-4 py-3"><PayBadge s={b.paymentStatus} /></td>
                          <td className="px-4 py-3"><StatusBadge b={b} /></td>
                          <td className="px-4 py-3 text-right">
                            <button onClick={(e) => { e.stopPropagation(); setOpenId(b.id); }} className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-[#0f2447] transition hover:border-[#0f2447] hover:bg-[#0f2447] hover:text-white">
                              View <ArrowRight className="h-3 w-3" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* mobile cards */}
              <div className="space-y-3 md:hidden">
                {bookings.map((b) => (
                  <div key={b.id} onClick={() => setOpenId(b.id)} className={`rounded-2xl border bg-white p-4 shadow-sm transition active:scale-[.99] ${b.isUrgent ? "border-red-200" : "border-slate-200"}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-bold text-[#0f2447]">{b.bookingRef}</p>
                        <p className="truncate text-base font-semibold text-slate-900">{b.customerName}</p>
                      </div>
                      <StatusBadge b={b} />
                    </div>
                    <p className="mt-2 text-xs text-slate-600">{b.pickupLocation} <span className="text-slate-400">→</span> {b.dropoffLocation}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span>{fmtDate(b.pickupDateTime)} · {fmtTime(b.pickupDateTime)}</span>
                      <span>{b.vehicleName}</span>
                      <span>{b.passengers} pax</span>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm">{amount(b)}<PayBadge s={b.paymentStatus} /></div>
                      <a href={waLink(b.customerPhone)} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-green-200 bg-green-50 px-3 text-xs font-semibold text-green-700">
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3">
              <button disabled={page <= 1} onClick={() => setParams({ page: String(page - 1) }, true)} className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-[#0f2447] disabled:opacity-30"><ChevronLeft className="h-3.5 w-3.5" /> Prev</button>
              <span className="text-xs text-slate-600">Page {page} of {totalPages}</span>
              <button disabled={page >= totalPages} onClick={() => setParams({ page: String(page + 1) }, true)} className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-[#0f2447] disabled:opacity-30">Next <ChevronRight className="h-3.5 w-3.5" /></button>
            </div>
          )}
        </>
      )}

      {openBooking && <BookingDrawer key={openBooking.id} booking={openBooking} vehicles={vehicles} drivers={drivers} onClose={() => setOpenId(null)} />}

      {toast && (
        <div role="status" className={`fixed bottom-4 left-1/2 z-[60] -translate-x-1/2 rounded-xl px-4 py-2.5 text-sm font-medium shadow-lg ${toast.ok ? "bg-[#0f2447] text-white" : "bg-red-600 text-white"}`}>{toast.text}</div>
      )}
    </div>
  );
}
