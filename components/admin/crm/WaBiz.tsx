"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getDesktopMode, openWaBusiness, parseWaLink, setDesktopMode, waMeLink, waPlatform, type WaDesktopMode } from "@/lib/wa-business";

/** WhatsApp Business mark: speech bubble with a B. */
export function WaBizIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="currentColor" fillRule="evenodd" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5.1-1.3A10 10 0 1 0 12 2Zm-3.4 5h4.1c1.9 0 3.1 1 3.1 2.5 0 1-.5 1.7-1.4 2.1 1.2.3 1.9 1.2 1.9 2.4 0 1.8-1.4 3-3.5 3H8.6V7Zm2.2 1.8v2.1h1.5c.8 0 1.2-.4 1.2-1 0-.7-.4-1.1-1.2-1.1h-1.5Zm0 3.8v2.6h1.7c.9 0 1.4-.5 1.4-1.3s-.5-1.3-1.4-1.3h-1.7Z" />
    </svg>
  );
}

/** Normal link to the chat; <WaBusinessRouter> opens it in WhatsApp Business. */
export function WaBiz({ phone, text, className, children, onOpen, title = "Open in WhatsApp Business" }: {
  phone: string; text?: string; className?: string; children?: React.ReactNode; onOpen?: () => void; title?: string;
}) {
  return (
    <a href={waMeLink(phone, text)} target="_blank" rel="noreferrer" title={title} onClick={onOpen}
      className={className ?? "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-95"}>
      <WaBizIcon /> {children ?? "WhatsApp Business"}
    </a>
  );
}

const HINT_KEY = "tsa-wa-web-hint";

/** Sends every wa.me link clicked inside the CRM to WhatsApp Business. Mounted once in the admin layout. */
export function WaBusinessRouter() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href^='https://wa.me/']") as HTMLAnchorElement | null;
      const link = a && parseWaLink(a.href);
      if (!link) return;
      e.preventDefault();
      openWaBusiness(link.phone, link.text);
      try {
        if (waPlatform(navigator.userAgent, navigator.maxTouchPoints) === "desktop" && getDesktopMode() === "web" && !localStorage.getItem(HINT_KEY)) {
          localStorage.setItem(HINT_KEY, "1");
          toast.info("WhatsApp Web opened", { duration: 12000, description: "It uses the phone linked there. Link your WhatsApp Business phone once: WhatsApp Business → Linked devices → Link a device." });
        }
      } catch { /* private window */ }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}

/** PC only: WhatsApp Web or the installed desktop app. Phones always open the Business app. */
export function WaDesktopChoice() {
  const [mode, setMode] = useState<WaDesktopMode | null>(null);
  useEffect(() => { if (waPlatform(navigator.userAgent, navigator.maxTouchPoints) === "desktop") setMode(getDesktopMode()); }, []);
  if (!mode) return null;
  return (
    <div className="flex items-center gap-1 rounded-xl bg-white/5 p-1 text-[11px] font-semibold text-slate-300" title="Where WhatsApp Business opens on this computer">
      <WaBizIcon className="ml-1.5 h-4 w-4 shrink-0 text-[#25D366]" />
      {(["web", "app"] as const).map((m) => (
        <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setDesktopMode(m); setMode(m); }} className={`min-h-8 flex-1 rounded-lg px-2 ${mode === m ? "bg-emerald-500/25 text-white" : "hover:text-white"}`}>
          {m === "web" ? "WhatsApp Web" : "PC app"}
        </button>
      ))}
    </div>
  );
}
