// What the owner should act on now. Feeds the CRM reminder popup and the daily "to-do" email to the owner.
// Same rules as the dashboard's "needs attention" cards (lib/ops/dashboard.ts), so the numbers match.
import { prisma } from "@/lib/prisma";
import { ACTIVE_DAYS } from "@/lib/ops/active-window";
import { sendEmailStrict } from "@/lib/notifications";

export type TodoItem = { id: string; ref: string; name: string; trip_date: string; phone: string | null; extra: string | null };
export type Todo = {
  today: string;
  followups: TodoItem[];  // quotation sent 2+ days ago, client hasn't answered, trip still ahead
  toComplete: TodoItem[]; // trip date passed but ride never marked completed / cancelled
  noDriver: TodoItem[];   // confirmed ride in the next 3 days with no driver
  total: number;
};

const COLS = `id::text, quote_reference ref, customer_name name, trip_date::text, customer_phone phone`;

export async function getTodo(): Promise<Todo> {
  const today = (await prisma.$queryRawUnsafe<{ d: string }[]>(`SELECT (now() AT TIME ZONE 'Asia/Riyadh')::date::text d`))[0].d;
  const q = (sql: string) => prisma.$queryRawUnsafe<TodoItem[]>(sql, today);
  const [followups, toComplete, noDriver] = await Promise.all([
    q(`SELECT ${COLS}, to_char(COALESCE(followup_at, sent_at) AT TIME ZONE 'Asia/Riyadh','DD Mon') extra FROM quotations
        WHERE NOT is_test AND status IN ('new','quoted') AND quote_stage IN ('sent','follow_up') AND trip_date >= $1::date
          AND COALESCE(followup_at, sent_at) < now() - interval '2 days' ORDER BY trip_date LIMIT 40`),
    q(`SELECT ${COLS}, NULL extra FROM quotations
        WHERE NOT is_test AND status IN ('confirmed','assigned') AND trip_date < $1::date AND COALESCE(return_date, trip_date) >= $1::date - ${ACTIVE_DAYS}
          AND COALESCE(return_date, trip_date) < $1::date ORDER BY trip_date DESC LIMIT 40`),
    q(`SELECT ${COLS}, NULL extra FROM quotations
        WHERE NOT is_test AND status IN ('confirmed','assigned') AND partner_id IS NULL AND driver_name IS NULL AND assigned_driver_id IS NULL
          AND trip_date BETWEEN $1::date AND $1::date + 3 ORDER BY trip_date LIMIT 40`),
  ]);
  return { today, followups, toComplete, noDriver, total: followups.length + toComplete.length + noDriver.length };
}

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Daily email to the owner (never to a client): rides to mark completed and quotations to chase. */
export async function sendDailyTodoEmail(): Promise<{ sent: boolean; items: number; error?: string }> {
  const t = await getTodo();
  if (t.followups.length + t.toComplete.length === 0) return { sent: false, items: 0 };
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://www.taxisaudiarabia.com";
  const to = process.env.ADMIN_EMAIL || "infotaxisaudiarabia@gmail.com";
  const list = (title: string, color: string, hint: string, rows: TodoItem[], extra: (r: TodoItem) => string) => rows.length ? `
    <div style="margin:0 0 16px;border:1px solid #E5E7EB;border-left:4px solid ${color};border-radius:10px;background:#fff;padding:12px 16px">
      <div style="font-weight:800;font-size:15px;color:#111">${title} (${rows.length})</div>
      <div style="font-size:12px;color:#6B7280;margin:2px 0 8px">${hint}</div>
      ${rows.map((r) => `<div style="font-size:13px;padding:4px 0;border-top:1px solid #F3F4F6">
        <a href="${site}/admin/quotations/${r.id}" style="color:#0F7A37;font-weight:700;text-decoration:none">${esc(r.ref)}</a>
        &nbsp;${esc(r.name)} · ${esc(r.trip_date)}${extra(r)}</div>`).join("")}
    </div>` : "";
  const html = `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:620px;margin:auto;background:#F9FAFB;padding:18px">
    <div style="background:#16A34A;color:#FACC15;font-weight:800;font-size:18px;padding:12px 16px;border-radius:10px">TSA — Today's to-do</div>
    <div style="padding:16px 0 0">
      ${list("Did these rides happen?", "#E11D48", "The trip date has passed. Open Ride Desk and press Ride completed (or Cancelled).", t.toComplete, () => "")}
      ${list("Quotations to follow up", "#F59E0B", "Sent over 2 days ago and the client has not answered yet.", t.followups, (r) => r.extra ? ` · last contact ${esc(r.extra)}` : "")}
      <p style="font-size:13px"><a href="${site}/admin/desk" style="color:#0F7A37;font-weight:700">Open Ride Desk</a></p>
    </div></div>`;
  const subject = `To-do: ${t.toComplete.length} ride(s) to mark completed · ${t.followups.length} quote(s) to follow up`;
  const r = await sendEmailStrict(to, subject, html);
  return r.ok ? { sent: true, items: t.toComplete.length + t.followups.length } : { sent: false, items: 0, error: r.error };
}
