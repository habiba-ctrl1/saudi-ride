// Opens a chat in the WhatsApp BUSINESS app instead of the normal WhatsApp app. Client-safe.
//   Android  intent:// pinned to the package com.whatsapp.w4b (WhatsApp Business); wa.me if it is not installed
//   iPhone   whatsapp-smb:// (the Business app's own scheme); wa.me if nothing opened
//   PC       WhatsApp Web in one reusable tab (it uses the phone that is linked there), or the desktop app if chosen
// Every wa.me link inside the CRM is routed through here by <WaBusinessRouter>, so plain links keep working too.

export const waDigits = (phone: string | null | undefined) => {
  let d = (phone ?? "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (/^05\d{8}$/.test(d)) d = `966${d.slice(1)}`; // Saudi mobile written without the country code
  return d;
};

export function waMeLink(phone: string, text?: string | null) {
  return `https://wa.me/${waDigits(phone)}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export type WaPlatform = "android" | "ios" | "desktop";
export type WaDesktopMode = "web" | "app";
const MODE_KEY = "tsa-wa-desktop";

export function waPlatform(ua: string, touchPoints = 0): WaPlatform {
  if (/android/i.test(ua)) return "android";
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && touchPoints > 1)) return "ios";
  return "desktop";
}

export function waBusinessUrl(platform: WaPlatform, phone: string, text?: string | null, desktop: WaDesktopMode = "web"): string {
  const d = waDigits(phone);
  const q = `phone=${d}${text ? `&text=${encodeURIComponent(text)}` : ""}`;
  if (platform === "android") {
    return `intent://send?${q}#Intent;scheme=whatsapp;package=com.whatsapp.w4b;S.browser_fallback_url=${encodeURIComponent(waMeLink(phone, text))};end`;
  }
  if (platform === "ios") return `whatsapp-smb://send?${q}`;
  return desktop === "app" ? `whatsapp://send?${q}` : `https://web.whatsapp.com/send?${q}`;
}

export function getDesktopMode(): WaDesktopMode {
  try { return localStorage.getItem(MODE_KEY) === "app" ? "app" : "web"; } catch { return "web"; }
}
export function setDesktopMode(m: WaDesktopMode) {
  try { localStorage.setItem(MODE_KEY, m); } catch { /* private window */ }
}

/** Call from a click handler (browsers block app links and new tabs otherwise). */
export function openWaBusiness(phone: string, text?: string | null) {
  const platform = waPlatform(navigator.userAgent, navigator.maxTouchPoints);
  const mode = getDesktopMode();
  const url = waBusinessUrl(platform, phone, text, mode);
  if (platform === "desktop" && mode === "web") {
    const w = window.open(url, "tsa-wa-business");
    if (w) { try { w.opener = null; } catch { /* cross-origin */ } w.focus(); }
    return;
  }
  window.location.href = url;
  if (platform === "ios") {
    // Business app missing: the page is still in front after a moment, so fall back to the normal link.
    setTimeout(() => { if (document.visibilityState === "visible") window.location.href = waMeLink(phone, text); }, 1800);
  }
}

/** Reads phone + text back out of a wa.me link (used by the router). */
export function parseWaLink(href: string): { phone: string; text: string | null } | null {
  try {
    const u = new URL(href);
    if (u.hostname !== "wa.me") return null;
    const phone = u.pathname.replace(/\D/g, "");
    return phone ? { phone, text: u.searchParams.get("text") } : null;
  } catch { return null; }
}
