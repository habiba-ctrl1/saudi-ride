"use client";

import { Area, Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TrendPoint } from "@/lib/ops/trend";

const k = (n: number) => (Math.abs(n) >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `${Math.round(n)}`);
const sar = (n: number) => `SAR ${Math.round(n).toLocaleString("en-US")}`;

function Tip({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
      <div className="mb-1 font-bold text-slate-900">{label}</div>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2 text-slate-600">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          {p.name}: <b className="text-slate-900">{p.name.includes("SAR") ? sar(p.value) : p.value}</b>
        </div>
      ))}
    </div>
  );
}

/** Money per month: received (bars) and profit where driver cost is known (line). */
export function MoneyTrend({ data }: { data: TrendPoint[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="crmRev" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity={0.95} />
              <stop offset="100%" stopColor="#0d9488" stopOpacity={0.55} />
            </linearGradient>
            <linearGradient id="crmProfit" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.25} />
              <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={k} tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
          <Tooltip content={<Tip />} cursor={{ fill: "rgba(16,185,129,0.06)" }} />
          <Bar dataKey="revenue" name="Received (SAR)" fill="url(#crmRev)" radius={[8, 8, 0, 0]} maxBarSize={44} animationDuration={900} />
          <Area type="monotone" dataKey="profit" name="Profit (SAR)" stroke="none" fill="url(#crmProfit)" animationDuration={1200} />
          <Line type="monotone" dataKey="profit" name="Profit (SAR)" stroke="#7c3aed" strokeWidth={2.5} dot={{ r: 3.5, fill: "#7c3aed", strokeWidth: 0 }} activeDot={{ r: 5 }} animationDuration={1200} legendType="none" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Quotations made per month and how many turned into bookings. */
export function QuoteTrend({ data }: { data: TrendPoint[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
          <Tooltip content={<Tip />} cursor={{ fill: "rgba(14,165,233,0.06)" }} />
          <Bar dataKey="quotes" name="Quotations made" fill="#38bdf8" radius={[6, 6, 0, 0]} maxBarSize={28} animationDuration={900} />
          <Bar dataKey="won" name="Became bookings" fill="#f59e0b" radius={[6, 6, 0, 0]} maxBarSize={28} animationDuration={1100} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
