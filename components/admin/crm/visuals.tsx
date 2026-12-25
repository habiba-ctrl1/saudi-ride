"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

// ── City photo for a trip, from the site's own location pictures ──────────────────────────────
const CITY: [RegExp, string][] = [
  [/makk?ah|mecca|haram\b|مكة|مكه/i, "makkah"], [/madina|medina|\bMED\b|المدينة/i, "madinah"], [/jedd?ah|\bJED\b|جدة/i, "jeddah"], [/khobar|الخبر|bahrain|البحرين/i, "alkhobar"],
  [/dammam|\bDMM\b|dhahran|jubail|qatif|الدمام/i, "dammam"], [/al\s?-?ula|العلا/i, "alula"], [/diriyah|الدرعية/i, "diriyah"], [/taif|الطائف/i, "taif"], [/abha|khamis|أبها/i, "abha"], [/yanbu|ينبع/i, "yanbu"],
  [/tabuk|تبوك/i, "tabuk"], [/neom|نيوم/i, "neom"], [/abu\s?dhabi|dubai|uae|أبو ?ظبي|دبي/i, "abudhabi"], [/amman|jordan|الأردن/i, "amman"], [/riyadh|\bRUH\b|الرياض/i, "riyadh"],
];
export const cityImage = (...places: (string | null | undefined)[]): string | null => {
  for (const p of places) for (const [re, f] of CITY) if (p && re.test(p)) return `/locations/${f}-hero.webp`;
  return null;
};

export function CityThumb({ dropoff, pickup, className = "h-14 w-14" }: { dropoff: string | null; pickup: string | null; className?: string }) {
  const src = cityImage(dropoff, pickup);
  return (
    <span className={`crm-thumb relative block shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-emerald-500 to-sky-600 ${className}`} aria-hidden="true">
      {src ? <Image src={src} alt="" fill sizes="160px" className="object-cover" /> : <CarShape className="absolute inset-x-1 bottom-2 text-white/90" />}
    </span>
  );
}

function CarShape({ className = "", spin = false }: { className?: string; spin?: boolean }) {
  return (
    <svg viewBox="0 0 120 44" className={className} aria-hidden="true">
      <path fill="currentColor" d="M6 30c0-6 3-9 10-10l12-2 13-11c3-2 6-3 10-3h22c5 0 9 2 12 5l10 9 14 2c6 1 8 4 8 10v3c0 2-1 3-3 3H9c-2 0-3-1-3-3v-3Z" />
      <path fill="#0f3d34" opacity=".75" d="M35 18 45 9.500c2-1.500 4-2 7-2h6V18H35Zm27-10.500h11c4 0 7 1 9 3.500l6 7H62V7.500Z" />
      <rect x="110" y="23" width="6" height="4" rx="2" fill="#FACC15" />
      {[30, 92].map((x) => (
        <g key={x} transform={`translate(${x} 35)`}>
          <circle r="8.500" fill="#0b1220" /><g className={spin ? "crm-wheel" : ""}><circle r="4" fill="#cbd5e1" /><path d="M-4 0h8M0-4v8" stroke="#475569" strokeWidth="1.500" /></g>
        </g>
      ))}
    </svg>
  );
}

/** Moving road scene for the Today banner. The sky follows Riyadh time. Decoration only; still when reduced motion is on. */
export function TravelScene({ hour }: { hour: number }) {
  const night = hour < 5 || hour >= 19;
  const dusk = !night && (hour < 7 || hour >= 17);
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 overflow-hidden" aria-hidden="true">
      <span className={`absolute right-[12%] top-9 h-10 w-10 rounded-full ${night ? "bg-slate-100/80 shadow-[0_0_24px_6px_rgba(226,232,240,.35)]" : dusk ? "bg-orange-300/90 shadow-[0_0_28px_8px_rgba(253,186,116,.5)]" : "bg-yellow-300/90 shadow-[0_0_28px_8px_rgba(253,224,71,.45)]"}`} />
      <div className="crm-skyline absolute bottom-6 left-0 flex h-20 w-[200%] text-emerald-950/45">
        {[0, 1].map((k) => (
          <svg key={k} viewBox="0 0 1200 80" preserveAspectRatio="none" className="h-full w-1/2">
            <path fill="currentColor" d="M0 80V62q90-22 190-6t180-4V40h16V28h10v12h14v14h24V34h20v20h30V14q0-8 5-12 5 4 5 12v40h26V38h22v18h24q80 10 160-6t150 8V46h14V22l8-12 8 12v24h14v14q60-14 120-6L1200 62V80Z" />
            {[250, 262, 760, 1080].map((x, i) => <path key={x} d={`M${x} 66q${i % 2 ? 2 : -2}-14 0-26m0 0q-8-6-14 2m14-2q8-6 14 2m-14-2q-4-10-12-8m12 8q4-10 12-8`} stroke="currentColor" strokeWidth="2.500" fill="none" />)}
          </svg>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-0 h-7 bg-slate-950/55"><div className="crm-road absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2" /></div>
      <div className="crm-drive absolute bottom-2 left-0 w-24 text-white"><CarShape spin /></div>
    </div>
  );
}

/** Small burst of confetti for good news. Change `fire` to run it again. */
export function Confetti({ fire }: { fire: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!fire) return;
    setOn(true);
    const t = setTimeout(() => setOn(false), 2200);
    return () => clearTimeout(t);
  }, [fire]);
  if (!on) return null;
  const colors = ["#16A34A", "#FACC15", "#0ea5e9", "#f43f5e", "#8b5cf6"];
  return (
    <div className="pointer-events-none fixed inset-0 z-[80] overflow-hidden" aria-hidden="true">
      {Array.from({ length: 44 }, (_, i) => (
        <span key={`${fire}-${i}`} className="crm-confetti absolute top-1/3 h-2.5 w-1.5 rounded-sm" style={{
          left: "50%", background: colors[i % colors.length], ["--x" as string]: `${Math.round(Math.cos(i * 2.4) * (120 + (i % 7) * 45))}px`,
          ["--y" as string]: `${Math.round(-140 + (i % 9) * 62)}px`, ["--r" as string]: `${i * 47}deg`, animationDelay: `${(i % 6) * 25}ms`,
        }} />
      ))}
    </div>
  );
}
