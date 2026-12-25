"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { contactConfig, recoveryContact } from "@/lib/config/contact";
import { getUtm } from "@/lib/utm";
import { isBusinessWaUrl, newWaRef, withWaRef } from "@/lib/wa-ref";

const BUSINESS_NUMBERS = Array.from(new Set([contactConfig.whatsappNumber, recoveryContact.whatsappNumber]));
const LANDING_KEY = "tsa_landing";

type Landing = { path: string; referrerHost: string | null };

function getLanding(): Landing | null {
  try {
    return JSON.parse(sessionStorage.getItem(LANDING_KEY) || "null") as Landing | null;
  } catch {
    return null;
  }
}

/**
 * One listener for the whole site: any click on a link to our WhatsApp business number gets
 * "Ref: W-XXXXX" appended to its prefilled text, and the page it came from is logged once per
 * ref. Covers every existing CTA without touching them (61 files build wa.me links).
 * One ref per page view, so repeated clicks on the same page reuse it.
 */
export function WhatsAppRefTagger() {
  const pathname = usePathname();
  const refForPage = useRef<{ path: string; ref: string } | null>(null);
  const logged = useRef(new Set<string>());

  // Remember where this visit started and who sent it (first page only).
  useEffect(() => {
    try {
      if (sessionStorage.getItem(LANDING_KEY)) return;
      let referrerHost: string | null = null;
      if (document.referrer) {
        const r = new URL(document.referrer);
        if (r.host !== window.location.host) referrerHost = r.hostname;
      }
      sessionStorage.setItem(LANDING_KEY, JSON.stringify({ path: window.location.pathname, referrerHost }));
    } catch {
      /* storage blocked — attribution falls back to the click page only */
    }
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.type === "auxclick" && e.button !== 1) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a) return;
      let url: URL;
      try {
        url = new URL(a.href);
      } catch {
        return;
      }
      if (!isBusinessWaUrl(url, BUSINESS_NUMBERS)) return;

      const path = window.location.pathname;
      if (refForPage.current?.path !== path) refForPage.current = { path, ref: newWaRef() };
      const ref = refForPage.current.ref;

      const tagged = withWaRef(url, ref);
      if (!tagged) return; // message already carries a reference (e.g. quote form)
      a.href = tagged; // the browser follows the href as it is when the click's default action runs

      if (logged.current.has(ref)) return;
      logged.current.add(ref);
      const landing = getLanding();
      const utm = getUtm();
      const body = JSON.stringify({
        ref,
        path,
        landingPath: landing?.path ?? path,
        referrerHost: landing?.referrerHost ?? null,
        cta: (a.getAttribute("aria-label") || a.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80),
        locale: document.documentElement.lang || null,
        utmSource: utm.utm_source ?? null,
        utmMedium: utm.utm_medium ?? null,
        utmCampaign: utm.utm_campaign ?? null,
      });
      try {
        const sent = navigator.sendBeacon?.("/api/track/wa-click", new Blob([body], { type: "application/json" }));
        if (!sent) void fetch("/api/track/wa-click", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true });
      } catch {
        /* tracking must never block the WhatsApp hand-off */
      }
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("auxclick", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("auxclick", onClick, true);
    };
  }, []);

  // Keep the ref stable per page view; a new page gets a new ref on its first click.
  useEffect(() => {
    if (refForPage.current && refForPage.current.path !== pathname) refForPage.current = null;
  }, [pathname]);

  return null;
}
