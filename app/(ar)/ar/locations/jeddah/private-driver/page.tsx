import type { Metadata } from "next";
import { generateMetadata as seo } from "@/lib/seo";
import { AlulaChildPageAr } from "@/components/ar/AlulaArabic";
import { AR_DRIVER_PAGES, AR_DRIVER_HUBS } from "@/lib/data/driver-pages-ar";

// Arabic car-with-driver page for Jeddah (2026-12-14). Pairs with the English
// /locations/jeddah/private-driver via hreflang.
export const revalidate = 86400;

const page = AR_DRIVER_PAGES.jeddah;
const hub = AR_DRIVER_HUBS.jeddah;

export const metadata: Metadata = seo({
  title: page.title,
  description: page.metaDescription,
  path: "/ar/locations/jeddah/private-driver",
  locale: "ar",
  image: `https://taxisaudiarabia.com${hub.image.src}`,
  hreflangPaths: { en: "/locations/jeddah/private-driver", ar: "/ar/locations/jeddah/private-driver" },
});

export default function ArabicJeddahPrivateDriverPage() {
  return <AlulaChildPageAr page={page} hub={{ ...hub, siblings: [...hub.siblings] }} />;
}
