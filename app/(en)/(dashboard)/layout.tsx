import Link from "next/link";
import { LogOut } from "lucide-react";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { openReviewCount } from "@/lib/ops/review";
import { SidebarNav, MobileNav } from "@/components/admin/AdminNav";
import { ReminderCenter } from "@/components/admin/crm/ReminderCenter";
import { CrmActions } from "@/components/admin/crm/CrmActions";
import { WaBusinessRouter, WaDesktopChoice } from "@/components/admin/crm/WaBiz";
import "./crm.css";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  if (!session || (session.user as { role?: string })?.role !== "ADMIN") {
    redirect("/admin/login");
  }

  const reviewCount = await openReviewCount();
  const adminName  = session.user?.name  || "Admin";
  const adminEmail = session.user?.email || "";
  const initials   = adminName.charAt(0).toUpperCase();

  return (
    <div className="crm flex h-screen bg-gray-50 overflow-hidden">
      <CrmActions>
      <WaBusinessRouter />

      {/* ── Sidebar ─────────────────────────────────────────────── */}
      <aside className="crm-side hidden md:flex w-64 flex-col shrink-0 bg-gradient-to-b from-slate-950 via-slate-900 to-emerald-950 text-slate-200">

        {/* Logo */}
        <div className="h-16 flex items-center gap-3 px-5 border-b border-white/10 shrink-0">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-sm font-black text-white shadow-lg shadow-emerald-900/40">T</span>
          <Link href="/admin" className="leading-tight">
            <span className="block text-sm font-extrabold tracking-widest uppercase text-white">Taxi<span className="text-emerald-400">Saudi</span></span>
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300/90"><span className="crm-live-dot text-emerald-400" /> Live CRM</span>
          </Link>
        </div>

        <SidebarNav reviewCount={reviewCount} />

        {/* User + Sign out */}
        <div className="p-4 border-t border-white/10 shrink-0 space-y-2">
          <WaDesktopChoice />
          <div className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2">
            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-emerald-400 to-sky-500 flex items-center justify-center text-white font-bold text-sm shrink-0 ring-2 ring-white/20">
              {initials}
            </div>
            <div className="overflow-hidden min-w-0">
              <p className="text-sm font-semibold text-white truncate">{adminName}</p>
              <p className="text-xs text-slate-400 truncate">{adminEmail}</p>
            </div>
          </div>
          <Link
            href="/api/auth/signout"
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-rose-300 hover:text-rose-200 hover:bg-white/5 transition-all"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            Sign Out
          </Link>
        </div>
      </aside>

      {/* ── Main area ───────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Mobile top bar */}
        <header className="md:hidden bg-white border-b border-slate-200 shrink-0 relative z-30">
          <div className="h-14 flex items-center justify-between px-4">
            <span className="text-sm font-extrabold tracking-widest text-slate-900 uppercase">
              Taxi<span className="text-emerald-600">Saudi</span>
              <span className="ml-2 text-[10px] bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded font-bold tracking-wider">ADMIN</span>
            </span>
            <MobileNav reviewCount={reviewCount} />
          </div>
        </header>

        {/* Page content */}
        <main className="crm-main flex-1 overflow-y-auto p-5 pb-28 md:p-8 md:pb-28">
          {children}
        </main>
      </div>
      <ReminderCenter />
      </CrmActions>
    </div>
  );
}
