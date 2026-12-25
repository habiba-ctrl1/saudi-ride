import Link from "next/link";
import { Archive } from "lucide-react";

/** One place for everything whose date has passed. */
export function OldTabs({ active }: { active: "rides" | "leads" }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900"><Archive className="h-6 w-6 text-violet-600" /> Old rides and leads</h1>
        <p className="mt-1 text-sm text-slate-600">Everything whose date has passed. Nothing here is urgent and nothing is deleted.</p>
      </div>
      <nav className="inline-flex rounded-xl bg-slate-200/70 p-1 text-sm font-semibold" aria-label="Old records">
        {([["rides", "Rides", "/admin/old-rides"], ["leads", "Leads", "/admin/old-rides/leads"]] as const).map(([k, t, href]) => (
          <Link key={k} href={href} aria-current={active === k ? "page" : undefined} className={`inline-flex min-h-10 items-center rounded-lg px-5 ${active === k ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>{t}</Link>
        ))}
      </nav>
    </div>
  );
}
