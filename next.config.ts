import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // IMAP reader for the CRM (lib/ops/gmail-intake.ts): plain Node packages, not to be bundled.
  serverExternalPackages: ["imapflow", "mailparser"],
  // Hostinger deploy (scripts/deploy-hostinger.mjs) needs the standalone server;
  // normal local/Vercel builds are unchanged.
  output: process.env.HOSTINGER_BUILD === "1" ? "standalone" : undefined,
  // PDF invoice route reads Arabic font files at runtime (path.join(process.cwd(), ...))
  // rather than importing them, so Next's file tracer needs an explicit hint to bundle
  // them into the serverless function — otherwise it 404/ENOENTs on Vercel.
  outputFileTracingIncludes: {
    "/api/quotations/[id]/invoice": ["./lib/pdf/fonts/**", "./lib/pdf/*.png"],
    // Every route that renders a PDF (send email, receipt/invoice/version download) reads the fonts + TSA logo at runtime.
    "/api/admin/**": ["./lib/pdf/fonts/**", "./lib/pdf/*.png"],
    "/api/quotations/**": ["./lib/pdf/fonts/**", "./lib/pdf/*.png"],
  },
  async redirects() {
    // Purane /guides?id= duplicate URLs -> asli guide pages (301)
    const guideIdMap: Record<string, string> = {
      "jeddah-sim-guide": "/guides/jeddah-airport-sim-card",
      "meeqat-guide": "/guides/meeqat-locations",
      "riyal-cash-guide": "/guides/saudi-riyal-pilgrim-guide",
    };
    const guideRedirects = Object.entries(guideIdMap).map(([id, destination]) => ({
      source: "/guides",
      has: [{ type: "query" as const, key: "id", value: id }],
      destination,
      permanent: true,
    }));

    // Dammam sub-area "al-khobar" duplicated the standalone /locations/alkhobar
    // city page (same city, competing content) — consolidate into one URL.
    const dedupeRedirects = [
      {
        source: "/locations/dammam/al-khobar",
        destination: "/locations/alkhobar",
        permanent: true,
      },
      // 2026-11-21 (owner-approved, Q-A in seo/eastern-province-keyword-map.md):
      // the Dammam sub-area "dhahran" competed with the standalone
      // /locations/dhahran for "dhahran taxi" (0 impressions, never indexed).
      {
        source: "/locations/dammam/dhahran",
        destination: "/locations/dhahran",
        permanent: true,
      },
      // 2026-12-01 (owner-approved B1, seo-growth/14-implementation-log.md): Movenpick
      // hotel page had 0 impressions in 6 months, 73% text overlap with the other JED
      // hotel pages and was "Discovered – not indexed". Hotel pages that rank (Swissotel,
      // Pullman, Hilton, Fairmont, Conrad: pos 5–8) are kept. Target is the main JED→Makkah
      // page (no unverified claim that Hajar Tower belongs to the Clock Tower page).
      {
        source: "/routes/jeddah-airport-to-movenpick-makkah",
        destination: "/routes/jeddah-airport-to-makkah",
        permanent: true,
      },
      {
        source: "/ar/routes/jeddah-airport-to-movenpick-makkah",
        destination: "/ar/routes/jeddah-airport-to-makkah",
        permanent: true,
      },
      // 2026-12-14: on 3 Nov 2026 Google swapped the Riyadh-Dubai route page (a lead
      // page) for this guide on "riyadh to dubai by road / distance / drive" searches:
      // route page ~77 -> ~6 impressions a day, guide ~2 -> ~85 a day at 0.45% CTR.
      // The guide's useful parts now live on the route page; merge the two URLs.
      {
        source: "/blog/riyadh-to-dubai-taxi-gcc-road-trip",
        destination: "/routes/riyadh-to-dubai",
        permanent: true,
      },
      {
        source: "/ar/blog/riyadh-to-dubai-taxi-gcc-road-trip",
        destination: "/ar/routes/riyadh-to-dubai",
        permanent: true,
      },
    ];

    // Business decision (2026-08-02): we don't recruit drivers — the network
    // is already staffed — so the driver-jobs/chauffeur-jobs/taxi-driver-jobs
    // SEO pages are retired. Redirect each city to the closest real, relevant
    // page (its location page, its car-recovery page, or the homepage) so the
    // existing crawl trust lands somewhere useful instead of 404ing.
    const jobCityTarget: Record<string, string> = {
      riyadh: "/locations/riyadh",
      jeddah: "/locations/jeddah",
      makkah: "/locations/makkah",
      madinah: "/locations/madinah",
      dammam: "/locations/dammam",
      khobar: "/locations/alkhobar",
      taif: "/locations/taif",
      abha: "/locations/abha",
      yanbu: "/locations/yanbu",
      tabuk: "/services/car-recovery/tabuk",
      jubail: "/services/car-recovery/jubail",
      dhahran: "/locations/alkhobar",
      "khamis-mushait": "/locations/abha",
      buraidah: "/",
      "al-ahsa": "/",
      hail: "/",
      najran: "/",
      "al-qassim": "/",
    };
    const jobUrlBases = ["/driver-jobs", "/chauffeur-jobs", "/taxi-driver-jobs"];
    const jobCityRedirects = jobUrlBases.flatMap((base) =>
      Object.entries(jobCityTarget).map(([slug, destination]) => ({
        source: `${base}/${slug}`,
        destination,
        permanent: true,
      })),
    );
    const jobHubRedirects = jobUrlBases.map((base) => ({
      source: base,
      destination: "/services",
      permanent: true,
    }));

    // VIP pillar re-slugged (2026-08-27): /services/vip-luxury -> /services/vip-transportation
    // to target the primary "VIP Transportation Riyadh" intent. Preserve crawl trust.
    const vipRedirect = [
      {
        source: "/services/vip-luxury",
        destination: "/services/vip-transportation",
        permanent: true,
      },
    ];

    // Blog consolidation (approved 2026-10-02): two thin blog posts duplicated
    // the deeper guides on the same intent (cannibalization). Their unique
    // points were folded into the guides before redirecting.
    const blogMergeRedirects = [
      {
        source: "/blog/jeddah-airport-to-makkah-complete-taxi-guide-2025",
        destination: "/guides/jeddah-airport-to-makkah-guide",
        permanent: true,
      },
      {
        source: "/blog/makkah-to-madinah-taxi-journey-expectations",
        destination: "/guides/makkah-to-madinah-transport-guide",
        permanent: true,
      },
    ];

    // www -> apex (approved 2026-11-13): www served 200 on every URL and GSC showed
    // www URLs collecting impressions separately from the canonical apex pages.
    // Path and query string are preserved. Must stay first so it runs before the rest.
    const wwwRedirect = [
      {
        source: "/:path*",
        has: [{ type: "host" as const, value: "www.taxisaudiarabia.com" }],
        destination: "https://taxisaudiarabia.com/:path*",
        statusCode: 301 as const, // `permanent: true` would send 308
      },
    ];

    return [...wwwRedirect, ...guideRedirects,...dedupeRedirects, ...jobCityRedirects, ...jobHubRedirects, ...vipRedirect, ...blogMergeRedirects];
  },
  images: {
    // Cache optimised images for a year (default is 60 s). On the Hostinger shared plan every
    // /_next/image miss runs the optimizer (~1.9 s). CAUTION: when replacing a photo in /public,
    // give it a NEW filename — a file overwritten under the same name keeps showing the old
    // picture to returning visitors for up to a year. See docs/SERVER-SPEED-PLAN-2026-11-18.md.
    minimumCacheTTL: 31536000,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com"
      }
    ]
  }
};

export default nextConfig;
