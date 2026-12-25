"use client";

import Link from "next/link";
import { useCrm } from "@/components/admin/crm/CrmActions";
import { CountUp } from "@/components/admin/crm/CountUp";

/** The four numbers that matter today. Each one opens its list. */
export function HeroNumbers({ week, received }: { week: number; received: number }) {
  const { queue } = useCrm();
  const n = (k: string) => queue?.items.filter((i) => i.kind === k).length;
  const cards = [
    { l: "Need a price now", v: queue?.hotLeads, href: "/admin/upcoming?tab=hot", hot: true },
    { l: "To follow up", v: n("followup"), href: "/admin/upcoming?tab=follow" },
    { l: "Rides in the next 7 days", v: week, href: "/admin/calendar" },
    { l: "Received this month", v: received, p: "SAR ", href: "/admin?range=month" },
  ];
  return (
    <div className="relative mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
      {cards.map((x, i) => (
        <Link key={x.l} href={x.href} style={{ ["--i" as string]: i + 1 }}
          className={`crm-rise rounded-2xl px-4 py-3 backdrop-blur transition hover:-translate-y-0.5 ${x.hot && x.v ? "bg-gradient-to-br from-rose-600 to-orange-600 shadow-lg" : "border border-white/20 bg-slate-950/25 hover:bg-slate-950/40"}`}>
          <div className="text-2xl font-extrabold tabular-nums text-white">{x.v == null ? "–" : <CountUp value={x.v} prefix={x.p} />}</div>
          <div className="text-xs font-medium text-white">{x.l}</div>
        </Link>
      ))}
    </div>
  );
}
