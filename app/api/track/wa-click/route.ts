import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { WA_REF_RE } from "@/lib/wa-ref";

// Public beacon from WhatsAppRefTagger. Stores page/campaign attribution only — no personal data.
// Always answers 204 so a tracking failure can never surface to the visitor.
const str = (v: unknown, n: number) => {
  const s = typeof v === "string" ? v.trim().slice(0, n) : "";
  return s || null;
};
const pathOnly = (v: unknown) => {
  const s = str(v, 300);
  return s && s.startsWith("/") ? s.split(/[?#]/)[0] : null;
};

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for") ?? "unknown";
  if (!rateLimit({ key: `wa-click:${ip}`, limit: 30, windowMs: 60 * 60 * 1000 }).success) {
    return new NextResponse(null, { status: 204 });
  }
  try {
    const b = (await request.json()) as Record<string, unknown>;
    const ref = str(b.ref, 10);
    if (!ref || !WA_REF_RE.test(ref) || ref.length !== 7) return new NextResponse(null, { status: 204 });
    const host = str(b.referrerHost, 120);
    await prisma.$executeRawUnsafe(
      `INSERT INTO wa_clicks (ref, path, landing_path, referrer_host, cta, locale, utm_source, utm_medium, utm_campaign)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (ref) DO NOTHING`,
      ref,
      pathOnly(b.path),
      pathOnly(b.landingPath),
      host && /^[a-z0-9.-]+$/i.test(host) ? host.toLowerCase() : null,
      str(b.cta, 80),
      str(b.locale, 8),
      str(b.utmSource, 100),
      str(b.utmMedium, 100),
      str(b.utmCampaign, 150),
    );
  } catch (e) {
    console.error("wa-click track failed", e);
  }
  return new NextResponse(null, { status: 204 });
}
