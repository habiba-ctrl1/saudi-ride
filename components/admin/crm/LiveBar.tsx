"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

/**
 * Keeps a page live: shows the Riyadh clock, refreshes the server data every `every` seconds while the tab is open
 * (and when you come back to the tab), and says when the numbers were last updated.
 */
export function LiveBar({ every = 60, light = false }: { every?: number; light?: boolean }) {
  const router = useRouter();
  const [now, setNow] = useState<Date | null>(null);
  const [last, setLastState] = useState<number>(() => Date.now());
  const lastRef = useRef(last);
  const setLast = (t: number) => { lastRef.current = t; setLastState(t); };
  const [spin, setSpin] = useState(false);

  useEffect(() => {
    setNow(new Date());
    const clock = setInterval(() => setNow(new Date()), 1000);
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      setSpin(true);
      router.refresh();
      setLast(Date.now());
      setTimeout(() => setSpin(false), 800);
    };
    const poll = setInterval(refresh, every * 1000);
    const onVis = () => { if (document.visibilityState === "visible" && Date.now() - lastRef.current > 20000) refresh(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(clock); clearInterval(poll); document.removeEventListener("visibilitychange", onVis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [every, router]);

  const ago = now ? Math.max(0, Math.round((now.getTime() - last) / 1000)) : 0;
  const time = now?.toLocaleTimeString("en-GB", { timeZone: "Asia/Riyadh", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const base = light ? "border-white/25 bg-white/10 text-white" : "border-emerald-200 bg-white text-slate-700";
  return (
    <div className={`inline-flex items-center gap-3 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur ${base}`}>
      <span className="flex items-center gap-1.5"><span className={`crm-live-dot ${light ? "text-emerald-300" : "text-emerald-500"}`} /> Live</span>
      {time && <span className="tabular-nums opacity-90">{time} KSA</span>}
      <button
        type="button"
        onClick={() => { setSpin(true); router.refresh(); setLast(Date.now()); setTimeout(() => setSpin(false), 800); }}
        className="flex items-center gap-1 opacity-80 hover:opacity-100"
        title="Refresh now"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${spin ? "animate-spin" : ""}`} />
        {ago < 5 ? "just now" : ago < 60 ? `${ago}s ago` : `${Math.floor(ago / 60)}m ago`}
      </button>
    </div>
  );
}
