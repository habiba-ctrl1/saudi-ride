"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  X, Loader2, MessageCircle, Pencil, Ban, UserCheck, Download, FileText,
  FlaskConical, Trash2, MapPin, Car, Users, Wallet, History, StickyNote,
} from "lucide-react";
import {
  DISPLAY_META, PAYMENT_STATUS_META, SETTABLE_STATUSES, STATUS_LABEL, displayKey, type BookingStatus,
} from "@/lib/bookings/stages";
import {
  fmtDateTime, fromKsaInput, toKsaInput, waLink, type BookingRow, type DriverOpt, type VehicleOpt,
} from "@/lib/bookings/types";

type HistoryRow = { id: string; fromStatus: string | null; toStatus: string; note: string | null; changedBy: string | null; createdAt: string };
type Detail = {
  statusHistory: HistoryRow[];
  payment: { amount: number; status: string; paymentMethod: string; paidAt: string | null } | null;
  vehicle: { capacity: number; luggage: number; make: string | null; model: string | null; plateNumber: string | null } | null;
};

const input = "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f2447] focus:ring-2 focus:ring-[#0f2447]/10";
const label = "block text-[11px] font-semibold uppercase tracking-wide text-slate-500";

function Section({ icon: Icon, title, children }: { icon: typeof Car; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#0f2447]">
        <Icon className="h-4 w-4" /> {title}
      </h3>
      {children}
    </section>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1 text-sm">
      <span className="shrink-0 text-slate-500">{k}</span>
      <span className="text-right font-medium text-slate-900 break-words min-w-0">{v || <span className="text-slate-400">—</span>}</span>
    </div>
  );
}

export function BookingDrawer({
  booking, vehicles, drivers, onClose,
}: {
  booking: BookingRow;
  vehicles: VehicleOpt[];
  drivers: DriverOpt[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [mode, setMode] = useState<"view" | "edit" | "cancel">("view");

  // status change
  const [newStatus, setNewStatus] = useState<BookingStatus>(booking.status);
  const [statusNote, setStatusNote] = useState("");
  const [notify, setNotify] = useState(true);
  // assign
  const [driverId, setDriverId] = useState("");
  // cancel
  const [cancelReason, setCancelReason] = useState("");
  // edit
  const [f, setF] = useState(() => draftFrom(booking));
  // internal notes (always editable)
  const [notes, setNotes] = useState(booking.notes ?? "");

  const dk = displayKey(booking);
  const meta = DISPLAY_META[dk];
  const pay = PAYMENT_STATUS_META[booking.paymentStatus] ?? PAYMENT_STATUS_META.UNPAID;
  const wa = waLink(
    booking.customerPhone,
    `Hello ${booking.customerName}, regarding your booking ${booking.bookingRef}:\n• From: ${booking.pickupLocation}\n• To: ${booking.dropoffLocation}\n• Date & time: ${fmtDateTime(booking.pickupDateTime)}\n• Passengers: ${booking.passengers}\n• Vehicle: ${booking.vehicleName}`,
  );

  async function loadDetail() {
    try {
      const r = await fetch(`/api/admin/bookings/${booking.id}`, { cache: "no-store" });
      const d = await r.json();
      if (r.ok) setDetail(d.booking as Detail);
    } catch { /* drawer still works from row data */ }
  }

  useEffect(() => {
    setDetail(null);
    setMode("view");
    setNewStatus(booking.status);
    setNotes(booking.notes ?? "");
    setF(draftFrom(booking));
    setMsg(null);
    loadDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  async function patch(payload: Record<string, unknown>, okText = "Saved.") {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/admin/bookings/${booking.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const d = await r.json();
      if (!r.ok) { setMsg({ ok: false, text: d.error || "Update failed" }); return false; }
      const em = d.email as { sent: boolean; to?: string; error?: string } | undefined;
      setMsg({
        ok: !em?.error,
        text: em?.sent ? `${okText} Email sent to ${em.to}.` : em?.error ? `${okText} Email NOT sent: ${em.error}` : okText,
      });
      router.refresh();
      await loadDetail();
      return true;
    } catch {
      setMsg({ ok: false, text: "Network error" });
      return false;
    } finally { setBusy(false); }
  }

  async function applyStatus() {
    if (newStatus === booking.status) return;
    const ok = await patch({ status: newStatus, statusNote, notifyCustomer: notify }, `Status set to ${STATUS_LABEL[newStatus]}.`);
    if (ok) setStatusNote("");
  }

  async function confirmCancel() {
    const ok = await patch(
      { status: "CANCELLED", cancellationReason: cancelReason, notifyCustomer: notify },
      "Booking cancelled (record kept).",
    );
    if (ok) { setMode("view"); setCancelReason(""); setNewStatus("CANCELLED"); }
  }

  async function assignDriver() {
    if (!driverId) return;
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/admin/bookings/${booking.id}/assign`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ driverId }),
      });
      const d = await r.json();
      if (!r.ok) { setMsg({ ok: false, text: d.error || "Could not assign" }); return; }
      setMsg({ ok: true, text: `Assigned to ${d.booking?.driverName ?? "driver"}.` });
      setDriverId("");
      router.refresh();
      await loadDetail();
    } catch { setMsg({ ok: false, text: "Network error" }); }
    finally { setBusy(false); }
  }

  async function saveEdit() {
    const payload: Record<string, unknown> = {
      customerName: f.customerName, customerPhone: f.customerPhone, customerEmail: f.customerEmail,
      pickupLocation: f.pickupLocation, dropoffLocation: f.dropoffLocation,
      passengers: Number(f.passengers) || booking.passengers,
      flightNumber: f.flightNumber || null,
      vehicleId: f.vehicleId,
      paymentStatus: f.paymentStatus, paymentMethod: f.paymentMethod || null,
      driverName: f.driverName || null, driverPhone: f.driverPhone || null,
    };
    if (f.pickupDateTime) payload.pickupDateTime = fromKsaInput(f.pickupDateTime);
    if (f.totalPrice !== "" && Number(f.totalPrice) >= 0) payload.totalPrice = Number(f.totalPrice);
    const ok = await patch(payload, "Booking updated.");
    if (ok) setMode("view");
  }

  async function generateQuotation() {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/admin/bookings/${booking.id}/quotation`, { method: "POST" });
      const d = await r.json();
      if (!r.ok) { setMsg({ ok: false, text: d.error || "Could not generate quotation" }); return; }
      setMsg({ ok: true, text: `Quotation ${d.quotationRef} generated.` });
      router.refresh();
    } catch { setMsg({ ok: false, text: "Network error" }); }
    finally { setBusy(false); }
  }

  async function deleteTest() {
    if (!confirm(`Delete TEST booking ${booking.bookingRef}? This cannot be undone.`)) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/admin/bookings/${booking.id}`, { method: "DELETE" });
      const d = await r.json();
      if (!r.ok) { setMsg({ ok: false, text: d.error || "Delete failed" }); return; }
      router.refresh(); onClose();
    } catch { setMsg({ ok: false, text: "Network error" }); }
    finally { setBusy(false); }
  }

  const terminal = ["COMPLETED", "CANCELLED", "REFUNDED", "NO_SHOW"].includes(booking.status);
  const history: HistoryRow[] = [
    ...(detail?.statusHistory ?? []),
    { id: "created", fromStatus: null, toStatus: "CREATED", note: null, changedBy: null, createdAt: booking.createdAt },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Booking ${booking.bookingRef}`}>
      <div className="absolute inset-0 bg-[#0f2447]/40 backdrop-blur-[1px]" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-xl flex-col bg-slate-50 shadow-2xl animate-[drawerIn_.2s_ease-out]">
        <style>{`@keyframes drawerIn{from{transform:translateX(24px);opacity:.6}to{transform:none;opacity:1}}`}</style>

        {/* header */}
        <header className="border-b border-slate-200 bg-white px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-xs font-bold text-[#0f2447]">{booking.bookingRef}</p>
              <h2 className="truncate text-lg font-bold text-slate-900">{booking.customerName}</h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}>{meta.label}</span>
                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${pay.badge}`}>{pay.label}</span>
                {booking.isTest && <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">Test</span>}
              </div>
            </div>
            <button onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
          </div>

          {/* quick actions */}
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => setMode(mode === "edit" ? "view" : "edit")} className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${mode === "edit" ? "border-[#0f2447] bg-[#0f2447] text-white" : "border-slate-200 bg-white text-slate-700 hover:border-[#0f2447]"}`}>
              <Pencil className="h-3.5 w-3.5" /> Edit Booking
            </button>
            <a href="#drawer-status" className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-[#0f2447]">
              <History className="h-3.5 w-3.5" /> Change Status
            </a>
            <a href="#drawer-partner" className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-[#0f2447]">
              <UserCheck className="h-3.5 w-3.5" /> Assign Partner
            </a>
            <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-green-200 bg-green-50 px-3 text-xs font-semibold text-green-700 transition hover:bg-green-100">
              <MessageCircle className="h-3.5 w-3.5" /> Open WhatsApp
            </a>
            {!terminal && (
              <button onClick={() => setMode(mode === "cancel" ? "view" : "cancel")} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 transition hover:bg-red-50">
                <Ban className="h-3.5 w-3.5" /> Cancel Booking
              </button>
            )}
          </div>
        </header>

        {/* body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {msg && (
            <p className={`rounded-lg border px-3 py-2 text-sm ${msg.ok ? "border-green-200 bg-green-50 text-green-800" : "border-red-200 bg-red-50 text-red-700"}`}>{msg.text}</p>
          )}

          {mode === "cancel" && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-semibold text-red-800">Cancel {booking.bookingRef}?</p>
              <p className="mt-1 text-xs text-red-700">The booking is marked Cancelled and kept in the system — nothing is deleted.</p>
              <input className={input} placeholder="Reason (optional)" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
              {booking.customerEmail ? (
                <label className="mt-2 flex items-center gap-2 text-xs text-red-800">
                  <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="h-4 w-4 accent-[#0f2447]" />
                  Email {booking.customerEmail} about the cancellation
                </label>
              ) : <p className="mt-2 text-xs text-red-700">No customer email on file — nothing will be emailed.</p>}
              <div className="mt-3 flex gap-2">
                <button disabled={busy} onClick={confirmCancel} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-red-600 px-4 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50">
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Yes, cancel booking
                </button>
                <button onClick={() => setMode("view")} className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700">Keep booking</button>
              </div>
            </div>
          )}

          {mode === "edit" ? (
            <Section icon={Pencil} title="Edit booking">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={label}>Customer name<input className={input} value={f.customerName} onChange={(e) => setF({ ...f, customerName: e.target.value })} /></label>
                <label className={label}>Phone / WhatsApp<input className={input} value={f.customerPhone} onChange={(e) => setF({ ...f, customerPhone: e.target.value })} /></label>
                <label className={`${label} sm:col-span-2`}>Email<input className={input} value={f.customerEmail} onChange={(e) => setF({ ...f, customerEmail: e.target.value })} /></label>
                <label className={label}>Pickup<input className={input} value={f.pickupLocation} onChange={(e) => setF({ ...f, pickupLocation: e.target.value })} /></label>
                <label className={label}>Destination<input className={input} value={f.dropoffLocation} onChange={(e) => setF({ ...f, dropoffLocation: e.target.value })} /></label>
                <label className={label}>Travel date &amp; time (KSA)<input type="datetime-local" className={input} value={f.pickupDateTime} onChange={(e) => setF({ ...f, pickupDateTime: e.target.value })} /></label>
                <label className={label}>Passengers<input type="number" min={1} className={input} value={f.passengers} onChange={(e) => setF({ ...f, passengers: e.target.value })} /></label>
                <label className={label}>Vehicle
                  <select className={input} value={f.vehicleId} onChange={(e) => setF({ ...f, vehicleId: e.target.value })}>
                    {vehicles.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                </label>
                <label className={label}>Flight number<input className={input} value={f.flightNumber} onChange={(e) => setF({ ...f, flightNumber: e.target.value })} /></label>
                <label className={label}>Amount ({booking.currency})<input type="number" min={0} className={input} value={f.totalPrice} onChange={(e) => setF({ ...f, totalPrice: e.target.value })} /></label>
                <label className={label}>Payment status
                  <select className={input} value={f.paymentStatus} onChange={(e) => setF({ ...f, paymentStatus: e.target.value })}>
                    {Object.entries(PAYMENT_STATUS_META).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
                  </select>
                </label>
                <label className={label}>Payment method<input className={input} placeholder="cash / bank transfer" value={f.paymentMethod} onChange={(e) => setF({ ...f, paymentMethod: e.target.value })} /></label>
                <label className={label}>Partner / driver name<input className={input} value={f.driverName} onChange={(e) => setF({ ...f, driverName: e.target.value })} /></label>
                <label className={label}>Partner / driver phone<input className={input} value={f.driverPhone} onChange={(e) => setF({ ...f, driverPhone: e.target.value })} /></label>
              </div>
              <div className="mt-4 flex gap-2">
                <button disabled={busy} onClick={saveEdit} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0f2447] px-4 text-xs font-bold text-white hover:bg-[#16315f] disabled:opacity-50">
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save changes
                </button>
                <button onClick={() => { setMode("view"); setF(draftFrom(booking)); }} className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700">Discard</button>
              </div>
            </Section>
          ) : (
            <>
              <Section icon={Users} title="Customer">
                <Row k="Name" v={booking.customerName} />
                <Row k="Phone / WhatsApp" v={<a className="text-[#0f2447] underline-offset-2 hover:underline" href={`tel:${booking.customerPhone}`}>{booking.customerPhone}</a>} />
                <Row k="Email" v={booking.customerEmail ? <a className="text-[#0f2447] hover:underline" href={`mailto:${booking.customerEmail}`}>{booking.customerEmail}</a> : null} />
                <Row k="Created" v={fmtDateTime(booking.createdAt)} />
              </Section>

              <Section icon={MapPin} title="Trip">
                <Row k="Pickup" v={booking.pickupLocation} />
                <Row k="Destination" v={booking.dropoffLocation} />
                <Row k="Travel date & time (KSA)" v={fmtDateTime(booking.pickupDateTime)} />
                {booking.isRoundTrip && <Row k="Return" v={booking.returnDateTime ? fmtDateTime(booking.returnDateTime) : "Round trip"} />}
                <Row k="Service type" v={booking.serviceType?.replace(/_/g, " ").toLowerCase()} />
                <Row k="Flight number" v={booking.flightNumber} />
              </Section>

              <Section icon={Car} title="Vehicle, passengers & luggage">
                <Row k="Vehicle" v={booking.vehicleName} />
                <Row k="Category" v={booking.vehicleType.replace(/_/g, " ").toLowerCase()} />
                <Row k="Passengers" v={booking.passengers} />
                <Row k="Vehicle capacity" v={detail?.vehicle ? `${detail.vehicle.capacity} pax · ${detail.vehicle.luggage} bags` : null} />
                <p className="mt-1 text-xs text-slate-400">Luggage isn&apos;t captured per booking — check the customer notes below.</p>
              </Section>

              <Section icon={Wallet} title="Price & payment">
                <Row k="Quoted price" v={booking.totalPrice > 0 ? `${booking.currency} ${booking.totalPrice.toLocaleString()}` : <span className="text-amber-700">Not set</span>} />
                <Row k="Payment status" v={<span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${pay.badge}`}>{pay.label}</span>} />
                <Row k="Payment method" v={booking.paymentMethod} />
                {detail?.payment && <Row k="Payment record" v={`${booking.currency} ${detail.payment.amount} · ${detail.payment.status.toLowerCase()}${detail.payment.paidAt ? ` · ${fmtDateTime(detail.payment.paidAt)}` : ""}`} />}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {booking.quotationId && booking.quotationRef ? (
                    <a href={`/api/quotations/${booking.quotationId}/invoice`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0f2447] hover:border-[#0f2447]">
                      <Download className="h-3.5 w-3.5" /> Download {booking.quotationRef}
                    </a>
                  ) : (
                    <button disabled={busy || booking.totalPrice <= 0} onClick={generateQuotation} title={booking.totalPrice <= 0 ? "Set a confirmed price first" : undefined} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-[#0f2447] disabled:opacity-40">
                      <FileText className="h-3.5 w-3.5" /> Generate quotation
                    </button>
                  )}
                </div>
              </Section>
            </>
          )}

          <div id="drawer-partner" />
          <Section icon={UserCheck} title="Driver / partner">
            <Row k="Name" v={booking.driverName} />
            <Row k="Phone" v={booking.driverPhone ? <a className="text-[#0f2447] hover:underline" href={`tel:${booking.driverPhone}`}>{booking.driverPhone}</a> : null} />
            {drivers.length > 0 && !["COMPLETED", "CANCELLED", "REFUNDED", "NO_SHOW"].includes(booking.status) && (
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <label className={`${label} flex-1 min-w-[180px]`}>Assign registered driver
                  <select className={input} value={driverId} onChange={(e) => setDriverId(e.target.value)}>
                    <option value="">Select…</option>
                    {drivers.map((d) => <option key={d.id} value={d.id}>{d.name}{d.phone ? ` · ${d.phone}` : ""}</option>)}
                  </select>
                </label>
                <button disabled={busy || !driverId} onClick={assignDriver} className="min-h-[40px] rounded-lg bg-[#0f2447] px-4 text-xs font-bold text-white hover:bg-[#16315f] disabled:opacity-40">Assign</button>
              </div>
            )}
            <p className="mt-2 text-xs text-slate-400">Assigning sets the booking to Driver assigned and sends the existing driver-assignment notification. For an outside partner, use Edit Booking and type their name and phone.</p>
          </Section>

          <div id="drawer-status" />
          <Section icon={History} title="Status">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={label}>Set status
                <select className={input} value={newStatus} onChange={(e) => setNewStatus(e.target.value as BookingStatus)}>
                  {SETTABLE_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </label>
              <label className={label}>Note (optional)<input className={input} placeholder="Why / who confirmed" value={statusNote} onChange={(e) => setStatusNote(e.target.value)} /></label>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button disabled={busy || newStatus === booking.status} onClick={applyStatus} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0f2447] px-4 text-xs font-bold text-white hover:bg-[#16315f] disabled:opacity-40">
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Update status
              </button>
              {newStatus !== booking.status && ["CONFIRMED", "DRIVER_ASSIGNED", "COMPLETED", "CANCELLED"].includes(newStatus) && (
                booking.customerEmail ? (
                  <label className="flex items-center gap-2 text-xs text-slate-600">
                    <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="h-4 w-4 accent-[#0f2447]" />
                    Email {booking.customerEmail}
                  </label>
                ) : <span className="text-xs text-amber-700">No customer email — nothing will be emailed.</span>
              )}
            </div>

            <ol className="mt-4 space-y-3 border-l-2 border-slate-200 pl-4">
              {history.map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#0f2447]" />
                  <p className="text-sm font-semibold text-slate-900">
                    {h.toStatus === "CREATED" ? "Booking created" : <>{h.fromStatus ? `${STATUS_LABEL[h.fromStatus as BookingStatus] ?? h.fromStatus} → ` : ""}{STATUS_LABEL[h.toStatus as BookingStatus] ?? h.toStatus}</>}
                  </p>
                  <p className="text-xs text-slate-500">{fmtDateTime(h.createdAt)}{h.changedBy ? ` · ${h.changedBy}` : ""}</p>
                  {h.note && <p className="mt-0.5 text-xs text-slate-600">{h.note}</p>}
                </li>
              ))}
            </ol>
            {detail && detail.statusHistory.length === 0 && (
              <p className="mt-2 text-xs text-slate-400">Changes made before this feature existed aren&apos;t in the timeline; new changes are logged from now on.</p>
            )}
            {booking.cancellationReason && <p className="mt-2 text-xs text-red-700">Cancellation reason: {booking.cancellationReason}</p>}
          </Section>

          <Section icon={StickyNote} title="Internal admin notes">
            <textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes for admins (never shown to the customer)…" className={input} />
            <button disabled={busy || notes === (booking.notes ?? "")} onClick={() => patch({ notes }, "Notes saved.")} className="mt-2 min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:border-[#0f2447] disabled:opacity-40">Save notes</button>
          </Section>

          <div className="flex flex-wrap gap-2 pb-4">
            <button disabled={busy} onClick={() => patch({ isTest: !booking.isTest }, booking.isTest ? "Unmarked as test." : "Marked as test.")} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:border-slate-400 disabled:opacity-40">
              <FlaskConical className="h-3.5 w-3.5" /> {booking.isTest ? "Unmark test" : "Mark as test"}
            </button>
            {booking.isTest && (
              <button disabled={busy} onClick={deleteTest} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-40">
                <Trash2 className="h-3.5 w-3.5" /> Delete test booking
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

function draftFrom(b: BookingRow) {
  return {
    customerName: b.customerName,
    customerPhone: b.customerPhone,
    customerEmail: b.customerEmail ?? "",
    pickupLocation: b.pickupLocation,
    dropoffLocation: b.dropoffLocation,
    pickupDateTime: toKsaInput(b.pickupDateTime),
    passengers: String(b.passengers),
    vehicleId: b.vehicleId,
    flightNumber: b.flightNumber ?? "",
    totalPrice: b.totalPrice > 0 ? String(b.totalPrice) : "",
    paymentStatus: b.paymentStatus,
    paymentMethod: b.paymentMethod ?? "",
    driverName: b.driverName ?? "",
    driverPhone: b.driverPhone ?? "",
  };
}
