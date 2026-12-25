"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DISPLAY_META, displayKey } from "@/lib/bookings/stages";
import { fmtTime, ksaDayKey, type BookingRow } from "@/lib/bookings/types";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function BookingCalendar({
  bookings, month, onMonth, onOpen, capped,
}: {
  bookings: BookingRow[];
  month: string; // YYYY-MM
  onMonth: (m: string) => void;
  onOpen: (id: string) => void;
  capped: boolean;
}) {
  const [y, m] = month.split("-").map(Number);
  const [selected, setSelected] = useState<string | null>(null);

  const byDay = useMemo(() => {
    const map = new Map<string, BookingRow[]>();
    for (const b of bookings) {
      const k = ksaDayKey(b.pickupDateTime);
      (map.get(k) ?? map.set(k, []).get(k)!).push(b);
    }
    return map;
  }, [bookings]);

  const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: Array<number | null> = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const shift = (d: number) => {
    const dt = new Date(Date.UTC(y, m - 1 + d, 1));
    onMonth(`${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`);
    setSelected(null);
  };
  const todayKey = ksaDayKey(new Date());
  const keyOf = (day: number) => `${month}-${String(day).padStart(2, "0")}`;
  const title = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const dayList = selected ? byDay.get(selected) ?? [] : [];

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <h2 className="text-base font-bold text-[#0f2447]">{title}</h2>
        <div className="flex items-center gap-1.5">
          <button onClick={() => shift(-1)} aria-label="Previous month" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-[#0f2447]"><ChevronLeft className="h-4 w-4" /></button>
          <button onClick={() => { const n = new Date(Date.now() + 3 * 3600_000); onMonth(`${n.getUTCFullYear()}-${String(n.getUTCMonth() + 1).padStart(2, "0")}`); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0f2447]">Today</button>
          <button onClick={() => shift(1)} aria-label="Next month" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-[#0f2447]"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50 text-center text-[10px] font-bold uppercase tracking-wide text-slate-500 sm:text-[11px]">
        {WEEKDAYS.map((d) => <div key={d} className="py-2">{d}</div>)}
      </div>

      <div className="grid grid-cols-7">
        {cells.map((day, i) => {
          if (day === null) return <div key={i} className="min-h-[56px] border-b border-r border-slate-100 bg-slate-50/50 sm:min-h-[104px]" />;
          const k = keyOf(day);
          const list = byDay.get(k) ?? [];
          const isToday = k === todayKey;
          return (
            <button
              key={i}
              onClick={() => setSelected(selected === k ? null : k)}
              className={`group min-h-[56px] border-b border-r border-slate-100 p-1 text-left align-top transition hover:bg-slate-50 sm:min-h-[104px] sm:p-1.5 ${selected === k ? "bg-[#0f2447]/5 ring-2 ring-inset ring-[#0f2447]/30" : ""}`}
            >
              <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${isToday ? "bg-[#0f2447] text-white" : "text-slate-700"}`}>{day}</span>
              {/* desktop chips */}
              <div className="mt-1 hidden space-y-1 sm:block">
                {list.slice(0, 3).map((b) => (
                  <div
                    key={b.id}
                    onClick={(e) => { e.stopPropagation(); onOpen(b.id); }}
                    className={`truncate rounded border px-1.5 py-0.5 text-[11px] font-medium ${DISPLAY_META[displayKey(b)].calendar}`}
                    title={`${b.bookingRef} · ${b.customerName}`}
                  >
                    {fmtTime(b.pickupDateTime)} {b.customerName}
                  </div>
                ))}
                {list.length > 3 && <div className="px-1 text-[11px] font-semibold text-[#0f2447]">+{list.length - 3} more</div>}
              </div>
              {/* mobile dots */}
              <div className="mt-1 flex flex-wrap gap-0.5 sm:hidden">
                {list.slice(0, 6).map((b) => <span key={b.id} className={`h-1.5 w-1.5 rounded-full ${DISPLAY_META[displayKey(b)].dot}`} />)}
              </div>
            </button>
          );
        })}
      </div>

      {capped && <p className="border-t border-slate-100 bg-amber-50 px-4 py-2 text-xs text-amber-800">This month has more bookings than the calendar can show — narrow it with the filters above.</p>}

      {selected && (
        <div className="border-t border-slate-200 bg-slate-50 p-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#0f2447]">
            {new Date(`${selected}T12:00:00+03:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Riyadh" })} · {dayList.length} booking{dayList.length === 1 ? "" : "s"}
          </p>
          {dayList.length === 0 ? <p className="text-sm text-slate-500">No bookings on this day.</p> : (
            <ul className="space-y-2">
              {dayList.map((b) => (
                <li key={b.id}>
                  <button onClick={() => onOpen(b.id)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left transition hover:border-[#0f2447] hover:shadow-sm">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{fmtTime(b.pickupDateTime)} · {b.customerName}</p>
                      <p className="truncate text-xs text-slate-500">{b.pickupLocation} → {b.dropoffLocation}</p>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${DISPLAY_META[displayKey(b)].badge}`}>{DISPLAY_META[displayKey(b)].label}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-slate-100 px-4 py-3">
        {Object.values(DISPLAY_META).map((d) => (
          <span key={d.label} className="inline-flex items-center gap-1.5 text-[11px] text-slate-600"><span className={`h-2 w-2 rounded-full ${d.dot}`} />{d.label}</span>
        ))}
      </div>
    </div>
  );
}
