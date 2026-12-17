"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

// Layout effect on the client so the count starts before the first paint (no flash of the final number).
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/** Counts a number up from 0 when it first appears. Shows the final value straight away for reduced-motion users. */
export function CountUp({ value, prefix = "", suffix = "", duration = 900 }: { value: number; prefix?: string; suffix?: string; duration?: number }) {
  const [shown, setShown] = useState(value);
  const started = useRef(false);
  useIsoLayoutEffect(() => {
    if (started.current) { setShown(value); return; }
    started.current = true;
    if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches || value === 0) { setShown(value); return; }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(value * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    setShown(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  const neg = shown < 0;
  return <>{neg ? "−" : ""}{prefix}{Math.round(Math.abs(shown)).toLocaleString("en-US")}{suffix}</>;
}
