import type { Metadata } from "next";
import { generateMetadata as seo } from "@/lib/seo";
import { AlulaChildPageAr } from "@/components/ar/AlulaArabic";
import { AR_DRIVER_PAGES, AR_DRIVER_HUBS } from "@/lib/data/driver-pages-ar";

// Arabic car-with-driver page for Riyadh (2026-12-14). Pairs with the English
// /locations/riyadh/private-driver via hreflang.
export const revalidate = 86400;

const page = AR_DRIVER_PAGES.riyadh;
const hub = AR_DRIVER_HUBS.riyadh;

export const metadata: Metadata = seo({
  title: page.title,
  description: page.metaDescription,
  path: "/ar/locations/riyadh/private-driver",
  locale: "ar",
  image: `https://taxisaudiarabia.com${hub.image.src}`,
  hreflangPaths: { en: "/locations/riyadh/private-driver", ar: "/ar/locations/riyadh/private-driver" },
});

export default function ArabicRiyadhPrivateDriverPage() {
  return <AlulaChildPageAr page={page} hub={{ ...hub, siblings: [...hub.siblings] }} />;
}
