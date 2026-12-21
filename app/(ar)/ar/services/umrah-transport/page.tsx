import type { Metadata } from "next";
import { generateMetadata as seo } from "@/lib/seo";
import { AlulaChildPageAr } from "@/components/ar/AlulaArabic";
import { AR_UMRAH_PAGE, AR_UMRAH_HUB } from "@/lib/data/umrah-ar";

// Arabic Umrah transport page (2026-12-21). Pairs with the English
// /services/umrah-transport via hreflang.
export const revalidate = 86400;

const page = AR_UMRAH_PAGE;

export const metadata: Metadata = seo({
  title: page.title,
  description: page.metaDescription,
  path: "/ar/services/umrah-transport",
  locale: "ar",
  image: "https://taxisaudiarabia.com/services/umrah-transport-hero.webp",
  hreflangPaths: { en: "/services/umrah-transport", ar: "/ar/services/umrah-transport" },
});

export default function ArabicUmrahTransportPage() {
  return <AlulaChildPageAr page={page} hub={AR_UMRAH_HUB} path="/ar/services/umrah-transport" />;
}
