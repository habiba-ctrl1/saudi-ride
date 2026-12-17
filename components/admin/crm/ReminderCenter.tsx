"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CalendarCheck, Clock, MessageCircle, UserX, X } from "lucide-react";
import type { Todo, TodoItem } from "@/lib/ops/todo";

const SNOOZE_KEY = "tsa-reminders-snooze-until";
const SEEN_KEY = "tsa-reminders-seen";
const POLL_MS = 120_000;

const wa = (phone: string | null) => (phone ? `https://wa.me/${phone.replace(/[^0-9]/g, "")}` : null);
const day = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function Group({ icon: Icon, title, hint, tone, rows, extra, onGo }: {
  icon: React.ComponentType<{ className?: string }>; title: string; hint: string; tone: string; rows: TodoItem[];
  extra?: (r: TodoItem) => string | null; onGo: () => void;
}) {
  if (!rows.length) return null;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3">
      <div className="flex items-start gap-2.5">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-white ${tone}`}><Icon className="h-4 w-4" /></span>
        <div className="min-w-0">
          <div className="text-sm font-bold text-slate-900">{title} <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{rows.length}</span></div>
          <div className="text-xs text-slate-500">{hint}</div>
        </div>
      </div>
      <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto pr-1">
        {rows.slice(0, 12).map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
            <Link href={`/admin/quotations/${r.id}`} onClick={onGo} className="min-w-0 truncate">
              <span className="font-mono text-[11px] font-bold text-emerald-700">{r.ref}</span>{" "}
              <span className="font-medium text-slate-800">{r.name}</span>
              <span className="text-slate-400"> · {day(r.trip_date)}{extra?.(r) ? ` · ${extra(r)}` : ""}</span>
            </Link>
            {wa(r.phone) && (
              <a href={wa(r.phone)!} target="_blank" rel="noreferrer" title="WhatsApp" className="shrink-0 rounded-md p-1 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600"><MessageCircle className="h-4 w-4" /></a>
            )}
          </li>
        ))}
        {rows.length > 12 && <li className="px-2 text-xs text-slate-400">+ {rows.length - 12} more</li>}
      </ul>
    </div>
  );
}

/**
 * CRM-wide reminders: a bell (bottom right) with a live count, and a popup that opens by itself once per day when
 * something needs you (rides to mark completed, quotations to chase, rides with no driver). "Remind me in 1 hour" snoozes it.
 */
export function ReminderCenter() {
  const [todo, setTodo] = useState<Todo | null>(null);
  const [open, setOpen] = useState(false);
  const prevTotal = useRef<number | null>(null);

  const load = useCallback(async (auto: boolean) => {
    try {
      const r = await fetch("/api/admin/todo", { cache: "no-store" });
      if (!r.ok) return;
      const t = (await r.json()) as Todo;
      setTodo(t);
      const snoozed = Number(localStorage.getItem(SNOOZE_KEY) || 0) > Date.now();
      const seenToday = localStorage.getItem(SEEN_KEY) === t.today;
      const grew = prevTotal.current != null && t.total > prevTotal.current;
      if (auto && t.total > 0 && !snoozed && (!seenToday || grew)) setOpen(true);
      prevTotal.current = t.total;
    } catch { /* offline: keep the last data */ }
  }, []);

  useEffect(() => {
    const first = setTimeout(() => load(true), 1500);
    const poll = setInterval(() => { if (document.visibilityState === "visible") load(true); }, POLL_MS);
    return () => { clearTimeout(first); clearInterval(poll); };
  }, [load]);

  const close = () => { setOpen(false); if (todo) localStorage.setItem(SEEN_KEY, todo.today); };
  const snooze = () => { localStorage.setItem(SNOOZE_KEY, String(Date.now() + 3600_000)); close(); };
  const total = todo?.total ?? 0;

  return (
    <>
      <button
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-label={`Reminders${total ? ` (${total})` : ""}`}
        className={`fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full text-white shadow-xl transition hover:scale-105 ${total ? "bg-gradient-to-br from-rose-500 to-amber-500 shadow-rose-500/30" : "bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-600/30"}`}
      >
        <Bell className={`h-6 w-6 ${total ? "crm-ring" : ""}`} />
        {total > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-1.5 text-xs font-extrabold text-rose-600 shadow">{total}</span>}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-end p-4 sm:p-6" role="dialog" aria-modal="true" aria-label="Reminders">
          <button type="button" aria-label="Close reminders" className="crm-fade absolute inset-0 bg-slate-900/30 backdrop-blur-[2px]" onClick={close} />
          <div className="crm-pop relative w-full max-w-md overflow-hidden rounded-3xl bg-slate-50 shadow-2xl ring-1 ring-slate-900/10">
            <div className="crm-hero relative px-5 py-4 text-white">
              <button type="button" onClick={close} className="absolute right-3 top-3 rounded-full p-1.5 text-white/80 hover:bg-white/15 hover:text-white" aria-label="Close"><X className="h-4 w-4" /></button>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-100"><span className="crm-live-dot text-amber-300" /> Reminders</div>
              <div className="mt-1 text-xl font-extrabold">{total ? `${total} thing${total === 1 ? "" : "s"} need you` : "All clear"}</div>
              <div className="text-xs text-emerald-50/80">Updated every 2 minutes. You also get these by email every morning.</div>
            </div>
            <div className="max-h-[60vh] space-y-3 overflow-y-auto p-4">
              {todo && total === 0 && <p className="rounded-2xl bg-white p-4 text-sm text-slate-600">Nothing is waiting on you right now.</p>}
              {todo && (
                <>
                  <Group icon={CalendarCheck} tone="from-rose-400 to-red-600" title="Did these rides happen?" hint="Trip date has passed. Mark them completed (sends receipt + review link) or cancelled." rows={todo.toComplete} onGo={close} />
                  <Group icon={UserX} tone="from-amber-300 to-orange-500" title="Rides soon with no driver" hint="In the next 3 days. Assign a driver." rows={todo.noDriver} onGo={close} />
                  <Group icon={Clock} tone="from-sky-400 to-blue-600" title="Quotations to follow up" hint="Sent over 2 days ago, no answer yet." rows={todo.followups} extra={(r) => (r.extra ? `last ${r.extra}` : null)} onGo={close} />
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3">
              <button type="button" onClick={snooze} className="text-sm font-semibold text-slate-500 hover:text-slate-800">Remind me in 1 hour</button>
              <Link href="/admin/desk" onClick={close} className="inline-flex h-10 items-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white">Open Ride Desk</Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
