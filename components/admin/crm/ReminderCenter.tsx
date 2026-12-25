"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, CheckCircle2, X } from "lucide-react";
import { useCrm } from "@/components/admin/crm/CrmActions";
import { KIND, QueueButtons, whenText } from "@/components/admin/crm/TodayQueue";

const SNOOZE_KEY = "tsa-reminders-snooze-until";
const SEEN_KEY = "tsa-reminders-seen";

/**
 * CRM-wide reminders: a bell with a live count, and a popup that opens by itself once per day when something is urgent.
 * Every line has the button that finishes it. The Today page already shows the same list, so nothing pops up there.
 */
export function ReminderCenter() {
  const { queue, refresh } = useCrm();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [gone, setGone] = useState<Set<string>>(new Set());
  const panel = useRef<HTMLDivElement>(null);
  const items = (queue?.items ?? []).filter((i) => !gone.has(i.key));
  const urgent = items.filter((i) => i.urgent).length;

  useEffect(() => {
    if (!queue || path === "/admin" || !urgent) return;
    try {
      if (Number(localStorage.getItem(SNOOZE_KEY) || 0) > Date.now() || localStorage.getItem(SEEN_KEY) === queue.today) return;
      localStorage.setItem(SEEN_KEY, queue.today);
      setOpen(true);
    } catch { /* private window */ }
  }, [queue, path, urgent]);

  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [open]);

  const snooze = () => { try { localStorage.setItem(SNOOZE_KEY, String(Date.now() + 3600_000)); } catch { /* ignore */ } setOpen(false); };

  return (
    <>
      <button type="button" onClick={() => { setOpen(!open); if (!open) void refresh(); }} aria-label={`Reminders${items.length ? ` (${items.length})` : ""}`}
        className={`fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full text-white shadow-xl transition hover:scale-105 ${urgent ? "bg-gradient-to-br from-rose-500 to-amber-500 shadow-rose-500/30" : "bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-600/30"}`}>
        <Bell className={`h-6 w-6 ${urgent ? "crm-ring" : ""}`} />
        {items.length > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-1.5 text-xs font-extrabold text-rose-600 shadow">{items.length}</span>}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-end p-3 sm:p-6">
          <div className="crm-fade absolute inset-0 bg-slate-900/30 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
          <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Reminders" className="crm-pop relative w-full max-w-md overflow-hidden rounded-3xl bg-slate-50 shadow-2xl outline-none ring-1 ring-slate-900/10">
            <div className="crm-hero relative px-5 py-4 text-white">
              <button type="button" onClick={() => setOpen(false)} className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full text-white hover:bg-white/15" aria-label="Close"><X className="h-4 w-4" /></button>
              <div className="text-xl font-extrabold">{items.length ? `${items.length} thing${items.length === 1 ? "" : "s"} to do` : "All clear"}</div>
              <div className="text-xs text-white/85">{urgent ? `${urgent} urgent, shown first` : "Nothing urgent"}</div>
            </div>
            <div className="max-h-[60dvh] space-y-2 overflow-y-auto p-3">
              {!items.length && <p className="flex items-center gap-2 rounded-2xl bg-white p-4 text-sm text-slate-600"><CheckCircle2 className="h-5 w-5 text-emerald-600" /> Nothing is waiting for you.</p>}
              {items.slice(0, 10).map((i) => {
                const k = KIND[i.kind];
                return (
                  <div key={i.key} className="rounded-2xl border border-slate-200 bg-white p-3">
                    <div className="flex items-start gap-2.5">
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white ${k.tone}`}><k.icon className="h-4 w-4" /></span>
                      <div className="min-w-0 flex-1"><p className="text-sm font-bold text-slate-900">{k.label}: {i.name}</p><p className="truncate text-xs text-slate-500">{whenText(i)} · {i.pickup || "?"} → {i.dropoff || "?"}</p></div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2"><QueueButtons i={i} onLeave={() => setOpen(false)} onDone={(key) => setGone((s) => new Set(s).add(key))} /></div>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3">
              <button type="button" onClick={snooze} className="min-h-10 text-sm font-semibold text-slate-500 hover:text-slate-800">Remind me in 1 hour</button>
              <Link href="/admin" onClick={() => setOpen(false)} className="inline-flex h-10 items-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white">See the full list</Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
