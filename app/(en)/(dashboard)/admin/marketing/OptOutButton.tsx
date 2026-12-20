"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BellOff, Bell, Loader2 } from "lucide-react";

export default function OptOutButton({ contactKey, optedOut, disabled }: { contactKey: string; optedOut: boolean; disabled?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    const r = await fetch("/api/admin/marketing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contact_key: contactKey, opt_out: !optedOut }) });
    if (!r.ok) alert((await r.json().catch(() => ({}))).error || "Failed");
    setBusy(false);
    router.refresh();
  }
  return (
    <button onClick={toggle} disabled={busy || disabled} title={disabled ? "Needs migration 0039" : undefined}
      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40">
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : optedOut ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
      {optedOut ? "Allow again" : "Do not contact"}
    </button>
  );
}
