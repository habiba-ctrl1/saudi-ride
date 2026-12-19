import type { Metadata } from "next";
import { generateMetadata as seo } from "@/lib/seo";
import { AlulaChildPageAr } from "@/components/ar/AlulaArabic";
import { AR_RIYADH_VIP_PAGE, AR_DRIVER_HUBS } from "@/lib/data/driver-pages-ar";

// Arabic VIP / limousine page for Riyadh (2026-12-19). Pairs with the English
// /services/vip-transportation (which is Riyadh's VIP page) via hreflang.
export const revalidate = 86400;

const page = AR_RIYADH_VIP_PAGE;
const hub = AR_DRIVER_HUBS.riyadh;

export const metadata: Metadata = seo({
  title: page.title,
  description: page.metaDescription,
  path: "/ar/services/vip-transportation",
  locale: "ar",
  image: "https://taxisaudiarabia.com/services/vip-luxury-hero.webp",
  hreflangPaths: { en: "/services/vip-transportation", ar: "/ar/services/vip-transportation" },
});

export default function ArabicRiyadhVipPage() {
  return <AlulaChildPageAr page={page} hub={{ ...hub, siblings: [...hub.siblings] }} path="/ar/services/vip-transportation" />;
}
