import Link from "next/link";
import { faqSchema, speakableSchema, serviceSchema } from "@/lib/schema";
import { JsonLd } from "@/components/seo/JsonLd";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { TLDRSummary } from "@/components/seo/TLDRSummary";
import { RouteFromPrice } from "@/components/routes/RouteFromPrice";
import { withPriceFact, withPriceFaq } from "@/lib/data/route-from-prices";
import { contactConfig } from "@/lib/config/contact";
import { ROUTES_DATA } from "@/lib/data/routes";
import WhatsAppQuoteForm from "@/components/booking/WhatsAppQuoteForm";
import { AR_ALULA_CORPORATE, AR_ALULA_ROUTE_SLUGS } from "@/lib/data/routes-content-ar-alula";
import { AirportTransferSection } from "@/components/seo/AirportTransferSection";
import { airportView } from "@/lib/data/riyadh-airport-view";
import { AlulaRouteNavAr } from "@/components/ar/AlulaRouteNavAr";
import { QassimAirportSections } from "@/components/routes/QassimAirportSections";
import { HolyCitySections } from "@/components/routes/HolyCitySections";
import { JeddahMadinahSections } from "@/components/routes/JeddahMadinahSections";
import { AR_ROUTE_CONTENT_SLUGS } from "@/lib/data/routes-content-ar";
import { AR_XB_ROUTE_SLUGS } from "@/lib/data/cross-border-ar";
import { arHubsForRoute } from "@/lib/data/ar-hubs";

// Related Arabic routes (added 2026-11-16). The live crawl showed most
// /ar/routes/* pages had only 0–2 internal links pointing at them (there is no
// Arabic routes index), and GSC listed them as "Discovered – not indexed".
// Each Arabic route now links to up to 6 other Arabic routes that share a city,
// reverse direction first. The list is walked circularly from the current slug
// so links are spread across all routes instead of piling onto the first few.
function relatedArRoutes(slug: string) {
  const all = [...AR_ROUTE_CONTENT_SLUGS, ...AR_XB_ROUTE_SLUGS];
  const [from = "", to = ""] = slug.split("-to-");
  const root = (s: string) => s.split("-")[0];
  const start = Math.max(all.indexOf(slug), 0);
  const ordered = [...all.slice(start + 1), ...all.slice(0, start)];
  const reverse = `${to}-to-${from}`;
  const shares = (other: string) => {
    const [f = "", t = ""] = other.split("-to-");
    return [root(f), root(t)].some((r) => r === root(from) || r === root(to));
  };
  const picked = [
    ...ordered.filter((s) => s === reverse),
    ...ordered.filter((s) => s !== reverse && shares(s)),
  ].slice(0, 6);
  return picked
    .map((s) => {
      const r = ROUTES_DATA.find((x) => x.slug === s);
      return r?.fromCityAr && r?.toCityAr ? { slug: s, label: `تاكسي من ${r.fromCityAr} إلى ${r.toCityAr}` } : null;
    })
    .filter((x): x is { slug: string; label: string } => x !== null);
}

// 2026-12-13 L2 (seo/PROPOSAL-INDEXING-KUWAIT-2026-12-13.md): one targeted link from a strong
// AR route page to its corridor hub, which GSC lists as "Discovered – not indexed".
// /ar/routes/riyadh-to-doha = 1,454 impr/28d. Add slugs here only with evidence.
const AR_HUB_LINKS: Record<string, { href: string; label: string }> = {
  "riyadh-to-doha": { href: "/ar/cross-border/saudi-to-qatar", label: "جميع رحلات السعودية إلى قطر بالسيارة" },
  // 2026-12-17: Makkah hotel pages point to the main Jeddah Airport to Makkah page.
  ...Object.fromEntries(
    [
      "jeddah-airport-to-swissotel-makkah",
      "jeddah-airport-to-fairmont-makkah",
      "jeddah-airport-to-pullman-zamzam-makkah",
      "jeddah-airport-to-hilton-suites-makkah",
      "jeddah-airport-to-conrad-makkah",
      "jeddah-airport-to-makkah-clock-tower",
    ].map((s) => [s, { href: "/ar/routes/jeddah-airport-to-makkah", label: "تاكسي من مطار جدة إلى مكة لجميع الفنادق" }]),
  ),
};

export interface ArabicRouteContent {
  slug: string;
  /** Hero pill text, e.g. "الرحلة التنفيذية الأكثر طلباً". */
  badge: string;
  /** Extra hero sentence appended after the route's Arabic description. */
  introExtra: string;
  tldrAnswer: string;
  tldrFacts: { label: string; value: string }[];
  whyUs: { title: string; desc: string }[];
  faqs: { question: string; answer: string }[];
}

const VEHICLES = [
  { key: "sedan", nameAr: "سيدان تنفيذية (تويوتا كامري)", pax: "3 ركاب" },
  { key: "suv", nameAr: "GMC يوكن فاخرة", pax: "6 ركاب" },
  { key: "van", nameAr: "هيونداي ستاريا (فان عائلي)", pax: "7 ركاب" },
  { key: "luxury", nameAr: "مرسيدس بنز الفئة S (VIP)", pax: "3 ركاب" },
];

// Arabic corporate (Path B) block copy, keyed by slug. The invoicing paragraph
// and button labels are shared in the JSX; only heading/intro/prefills differ.
const AR_CORPORATE: Record<string, { heading: string; intro: string; waPrefill: string; emailSubject: string; emailBody: string }> = {
  "riyadh-to-dammam": {
    heading: "تنقلات فريق عمل بين الرياض والمنطقة الشرقية؟",
    intro:
      "لممر أرامكو والظهران والخبر نوفّر سيارات سيدان تنفيذية ودفع رباعي كبيرة مع سائقين محترفين — ذهاب فقط، أو ذهاب وعودة في نفس اليوم، أو بالساعة. ويمكن تشغيل تنقلات الموظفين المنتظمة عبر حساب واحد ونقطة تواصل واحدة بدلاً من الحجز لكل رحلة.",
    waPrefill: `السلام عليكم، استفسار عن تنقلات الشركات — الرياض / الدمام (المنطقة الشرقية).\n• الشركة: \n• الرحلات والتواريخ: \n• عدد الركاب لكل رحلة: \n• نوع السيارة (سيدان تنفيذية / SUV / فان): \n• هل تحتاج فاتورة (ضريبي / أمر شراء)؟: `,
    emailSubject: "طلب عرض سعر لتنقلات الشركات — الرياض–الدمام",
    emailBody: `مرحباً فريق تاكسي السعودية،\n\nنرغب بالحصول على عرض سعر مكتوب لتنقلات الشركات على ممر الرياض–الدمام / المنطقة الشرقية.\n\n• اسم الشركة: \n• اسم وصفة المسؤول: \n• الرحلات والتواريخ: \n• عدد الركاب لكل رحلة: \n• السيارة المفضّلة (سيدان تنفيذية / SUV / فان): \n• الرقم الضريبي: \n• مرجع أمر الشراء: \n\nيرجى تأكيد تفاصيل الفوترة وسعر ثابت قبل الحجز.\n\nشكراً لكم.`,
  },
  "jeddah-to-kaec": {
    heading: "زيارة أعمال إلى مدينة الملك عبدالله الاقتصادية؟",
    intro:
      "لزيارات ميناء الملك عبدالله والوادي الصناعي ومكاتب المدينة الاقتصادية نوفّر سيارات سيدان تنفيذية ودفع رباعي مع سائقين محترفين — ذهاب فقط أو بالساعة مع وقت انتظار. ويمكن تشغيل تنقلات الشركة المنتظمة عبر حساب واحد ونقطة تواصل واحدة بدلاً من الحجز لكل رحلة.",
    waPrefill: `السلام عليكم، استفسار عن تنقلات الشركات — جدة / مدينة الملك عبدالله الاقتصادية.\n• الشركة: \n• الرحلات والتواريخ: \n• عدد الركاب لكل رحلة: \n• نوع السيارة (سيدان تنفيذية / SUV / فان): \n• هل تحتاج فاتورة (ضريبي / أمر شراء)؟: `,
    emailSubject: "طلب عرض سعر لتنقلات الشركات — جدة–المدينة الاقتصادية",
    emailBody: `مرحباً فريق تاكسي السعودية،\n\nنرغب بالحصول على عرض سعر مكتوب لتنقلات الشركات بين جدة ومدينة الملك عبدالله الاقتصادية.\n\n• اسم الشركة: \n• اسم وصفة المسؤول: \n• الرحلات والتواريخ: \n• عدد الركاب لكل رحلة: \n• السيارة المفضّلة (سيدان تنفيذية / SUV / فان): \n• الرقم الضريبي: \n• مرجع أمر الشراء: \n\nيرجى تأكيد تفاصيل الفوترة وسعر ثابت قبل الحجز.\n\nشكراً لكم.`,
  },
  "dammam-to-doha": {
    heading: "سفر أعمال عبر الحدود من الدمام إلى الدوحة؟",
    intro:
      "لسفر الأعمال عبر منفذ سلوى إلى قطر نوفّر سيارات سيدان تنفيذية ودفع رباعي مع سائقين محترفين ذوي خبرة بالعبور. ندعمك في إجراءات العبور وتحمل أنت مستنداتك السارية. ويمكن تشغيل رحلات الشركة المنتظمة عبر حساب واحد ونقطة تواصل واحدة.",
    waPrefill: `السلام عليكم، تنقل شركات عبر الحدود — الدمام / الدوحة (قطر).\n• الشركة: \n• الرحلات والتواريخ: \n• عدد الركاب لكل رحلة: \n• نوع السيارة (سيدان تنفيذية / SUV / فان): \n• هل تحتاج فاتورة (ضريبي / أمر شراء)؟: `,
    emailSubject: "طلب عرض سعر لتنقلات الشركات — الدمام–الدوحة",
    emailBody: `مرحباً فريق تاكسي السعودية،\n\nنرغب بعرض سعر مكتوب لتنقلات الشركات عبر الحدود بين الدمام والدوحة في قطر (عبر منفذ سلوى).\n\n• اسم الشركة: \n• اسم وصفة المسؤول: \n• الرحلات والتواريخ: \n• عدد الركاب لكل رحلة: \n• السيارة المفضّلة (سيدان تنفيذية / SUV / فان): \n• الرقم الضريبي: \n• مرجع أمر الشراء: \n\nيرجى تأكيد تفاصيل الفوترة وسعر ثابت قبل الحجز.\n\nشكراً لكم.`,
  },
  "riyadh-to-dubai": {
    heading: "سيارة تنفيذية مع سائق من الرياض إلى دبي؟",
    intro:
      "لمسافري الأعمال إلى الإمارات نوفّر سيارة سيدان تنفيذية أو دفع رباعي مع سائق محترف — اعمل أو استرِح في الطريق مع توقفات مخطّطة. ندعمك في إجراءات العبور وتحمل أنت مستنداتك السارية. ويمكن تشغيل تنقلات الشركة المنتظمة عبر حساب واحد ونقطة تواصل واحدة.",
    waPrefill: `السلام عليكم، سيارة تنفيذية مع سائق — الرياض / دبي (الإمارات).\n• الشركة: \n• الرحلات والتواريخ: \n• عدد الركاب لكل رحلة: \n• نوع السيارة (سيدان تنفيذية / SUV / فان): \n• هل تحتاج فاتورة (ضريبي / أمر شراء)؟: `,
    emailSubject: "طلب عرض سعر لتنقلات الشركات — الرياض–دبي",
    emailBody: `مرحباً فريق تاكسي السعودية،\n\nنرغب بعرض سعر مكتوب لسيارة تنفيذية مع سائق بين الرياض ودبي في الإمارات.\n\n• اسم الشركة: \n• اسم وصفة المسؤول: \n• الرحلات والتواريخ: \n• عدد الركاب لكل رحلة: \n• السيارة المفضّلة (سيدان تنفيذية / SUV / فان): \n• الرقم الضريبي: \n• مرجع أمر الشراء: \n\nيرجى تأكيد تفاصيل الفوترة وسعر ثابت قبل الحجز.\n\nشكراً لكم.`,
  },
  "riyadh-to-doha": {
    heading: "سيارة تنفيذية مع سائق من الرياض إلى الدوحة؟",
    intro:
      "لمسافري الأعمال العابرين إلى قطر عبر منفذ سلوى نوفّر سيارات سيدان تنفيذية ودفع رباعي مع سائقين محترفين ذوي خبرة بالعبور. ندعمك في إجراءات العبور وتحمل أنت مستنداتك السارية. ويمكن تشغيل رحلات الشركة المنتظمة عبر حساب واحد ونقطة تواصل واحدة.",
    waPrefill: `السلام عليكم، سيارة تنفيذية مع سائق — الرياض / الدوحة (قطر).\n• الشركة: \n• الرحلات والتواريخ: \n• عدد الركاب لكل رحلة: \n• نوع السيارة (سيدان تنفيذية / SUV / فان): \n• هل تحتاج فاتورة (ضريبي / أمر شراء)؟: `,
    emailSubject: "طلب عرض سعر لتنقلات الشركات — الرياض–الدوحة",
    emailBody: `مرحباً فريق تاكسي السعودية،\n\nنرغب بعرض سعر مكتوب لتنقلات الشركات عبر الحدود بين الرياض والدوحة في قطر (عبر منفذ سلوى).\n\n• اسم الشركة: \n• اسم وصفة المسؤول: \n• الرحلات والتواريخ: \n• عدد الركاب لكل رحلة: \n• السيارة المفضّلة (سيدان تنفيذية / SUV / فان): \n• الرقم الضريبي: \n• مرجع أمر الشراء: \n\nيرجى تأكيد تفاصيل الفوترة وسعر ثابت قبل الحجز.\n\nشكراً لكم.`,
  },
  "doha-to-dammam": {
    heading: "سيارة تنفيذية مع سائق من الدوحة إلى الدمام؟",
    intro:
      "لمسافري الأعمال العائدين عبر منفذ سلوى إلى المنطقة الشرقية نوفّر سيارات سيدان تنفيذية ودفع رباعي مع سائقين محترفين ذوي خبرة بالعبور. ندعمك في إجراءات العبور وتحمل أنت مستنداتك السارية. ويمكن تشغيل رحلات الشركة المنتظمة عبر حساب واحد ونقطة تواصل واحدة.",
    waPrefill: `السلام عليكم، سيارة تنفيذية مع سائق — الدوحة (قطر) / الدمام.\n• الشركة: \n• الرحلات والتواريخ: \n• عدد الركاب لكل رحلة: \n• نوع السيارة (سيدان تنفيذية / SUV / فان): \n• هل تحتاج فاتورة (ضريبي / أمر شراء)؟: `,
    emailSubject: "طلب عرض سعر لتنقلات الشركات — الدوحة–الدمام",
    emailBody: `مرحباً فريق تاكسي السعودية،\n\nنرغب بعرض سعر مكتوب لتنقلات الشركات عبر الحدود بين الدوحة في قطر والدمام (عبر منفذ سلوى).\n\n• اسم الشركة: \n• اسم وصفة المسؤول: \n• الرحلات والتواريخ: \n• عدد الركاب لكل رحلة: \n• السيارة المفضّلة (سيدان تنفيذية / SUV / فان): \n• الرقم الضريبي: \n• مرجع أمر الشراء: \n\nيرجى تأكيد تفاصيل الفوترة وسعر ثابت قبل الحجز.\n\nشكراً لكم.`,
  },
  "doha-to-riyadh": {
    heading: "سيارة تنفيذية مع سائق من الدوحة إلى الرياض؟",
    intro:
      "لمسافري الأعمال العائدين إلى العاصمة السعودية عبر منفذ سلوى نوفّر سيارات سيدان تنفيذية ودفع رباعي مع سائقين محترفين ذوي خبرة بالعبور. ندعمك في إجراءات العبور وتحمل أنت مستنداتك السارية. ويمكن تشغيل رحلات الشركة المنتظمة عبر حساب واحد ونقطة تواصل واحدة.",
    waPrefill: `السلام عليكم، سيارة تنفيذية مع سائق — الدوحة (قطر) / الرياض.\n• الشركة: \n• الرحلات والتواريخ: \n• عدد الركاب لكل رحلة: \n• نوع السيارة (سيدان تنفيذية / SUV / فان): \n• هل تحتاج فاتورة (ضريبي / أمر شراء)؟: `,
    emailSubject: "طلب عرض سعر لتنقلات الشركات — الدوحة–الرياض",
    emailBody: `مرحباً فريق تاكسي السعودية،\n\nنرغب بعرض سعر مكتوب لتنقلات الشركات عبر الحدود بين الدوحة في قطر والرياض (عبر منفذ سلوى).\n\n• اسم الشركة: \n• اسم وصفة المسؤول: \n• الرحلات والتواريخ: \n• عدد الركاب لكل رحلة: \n• السيارة المفضّلة (سيدان تنفيذية / SUV / فان): \n• الرقم الضريبي: \n• مرجع أمر الشراء: \n\nيرجى تأكيد تفاصيل الفوترة وسعر ثابت قبل الحجز.\n\nشكراً لكم.`,
  },
  "alahsa-to-doha": {
    heading: "سيارة تنفيذية مع سائق من الأحساء إلى الدوحة؟",
    intro:
      "لمسافري الأعمال العابرين إلى قطر عبر منفذ سلوى — أقصر بوابة سعودية إلى الدوحة — نوفّر سيارات سيدان تنفيذية ودفع رباعي مع سائقين محترفين ذوي خبرة بالعبور. ندعمك في إجراءات العبور وتحمل أنت مستنداتك السارية. ويمكن تشغيل رحلات الشركة المنتظمة عبر حساب واحد ونقطة تواصل واحدة.",
    waPrefill: `السلام عليكم، سيارة تنفيذية مع سائق — الأحساء / الدوحة (قطر).\n• الشركة: \n• الرحلات والتواريخ: \n• عدد الركاب لكل رحلة: \n• نوع السيارة (سيدان تنفيذية / SUV / فان): \n• هل تحتاج فاتورة (ضريبي / أمر شراء)؟: `,
    emailSubject: "طلب عرض سعر لتنقلات الشركات — الأحساء–الدوحة",
    emailBody: `مرحباً فريق تاكسي السعودية،\n\nنرغب بعرض سعر مكتوب لتنقلات الشركات عبر الحدود بين الأحساء والدوحة في قطر (عبر منفذ سلوى).\n\n• اسم الشركة: \n• اسم وصفة المسؤول: \n• الرحلات والتواريخ: \n• عدد الركاب لكل رحلة: \n• السيارة المفضّلة (سيدان تنفيذية / SUV / فان): \n• الرقم الضريبي: \n• مرجع أمر الشراء: \n\nيرجى تأكيد تفاصيل الفوترة وسعر ثابت قبل الحجز.\n\nشكراً لكم.`,
  },
};

// Arabic Umrah group & family (Path B) block copy, keyed by slug. Shared badge,
// second paragraph and buttons live in the JSX.
const AR_UMRAH: Record<string, { heading: string; intro: string; waPrefill: string; emailSubject: string; emailBody: string }> = {
  "jeddah-airport-to-swissotel-makkah": {
    heading: "مسافرون كعائلة أو مجموعة عمرة؟",
    intro:
      "للعائلات والمجموعات نوفّر سيارة دفع رباعي كبيرة أو فان ليسافر الجميع معاً مع الأمتعة — سيارة واحدة وسائق واحد من مطار جدة مباشرة إلى فندق سويس أوتيل المقام مكة. استقبال في صالة الوصول، وتوقف عند الميقات لارتداء الإحرام عند الطلب، ومساعدة في الأمتعة عند الفندق.",
    waPrefill: `السلام عليكم، نقل عمرة — من مطار جدة إلى سويس أوتيل المقام مكة.\n• رقم الرحلة ووقت الوصول: \n• عدد الركاب (كبار / أطفال): \n• الأمتعة: \n• نوع السيارة (سيدان / SUV / فان): \n• توقف عند الميقات للإحرام؟: `,
    emailSubject: "طلب عرض سعر لنقل مجموعة عمرة — من مطار جدة إلى مكة",
    emailBody: `مرحباً فريق تاكسي السعودية،\n\nنرغب بعرض سعر مكتوب لنقل معتمرين من مطار جدة إلى مكة المكرمة.\n\n• اسم الوكالة / المجموعة: \n• اسم جهة الاتصال: \n• تاريخ الوصول ورقم الرحلة: \n• عدد المعتمرين (كبار / أطفال): \n• الأمتعة: \n• السيارات المطلوبة (SUV / فان): \n• الفندق في مكة: \n• توقف عند الميقات للإحرام؟: \n\nيرجى تأكيد سعر ثابت قبل الحجز.\n\nشكراً لكم.`,
  },
  "jeddah-to-madinah": {
    heading: "مسافرون إلى المدينة كعائلة أو مجموعة؟",
    intro:
      "للعائلات ومجموعات العمرة نوفّر سيارة دفع رباعي كبيرة أو فان ليسافر الجميع معاً مع الأمتعة — سيارة واحدة وسائق واحد من جدة إلى فندقك في المدينة قرب المسجد النبوي، مع توقفات للصلاة والراحة على طريق الحرمين.",
    waPrefill: `السلام عليكم، نقل عمرة — من جدة إلى المدينة المنورة.\n• التاريخ والوقت: \n• عدد الركاب (كبار / أطفال): \n• الأمتعة: \n• نوع السيارة (سيدان / SUV / فان): \n• فندق المدينة: `,
    emailSubject: "طلب عرض سعر لنقل مجموعة عمرة — من جدة إلى المدينة",
    emailBody: `مرحباً فريق تاكسي السعودية،\n\nنرغب بعرض سعر مكتوب لنقل معتمرين من جدة إلى المدينة المنورة.\n\n• اسم الوكالة / المجموعة: \n• اسم جهة الاتصال: \n• تاريخ الرحلة: \n• عدد المعتمرين (كبار / أطفال): \n• الأمتعة: \n• السيارات المطلوبة (SUV / فان): \n• فندق المدينة: \n\nيرجى تأكيد سعر ثابت قبل الحجز.\n\nشكراً لكم.`,
  },
  "makkah-to-madinah": {
    heading: "مجموعة عمرة بين الحرمين؟",
    intro:
      "للعائلات ومجموعات العمرة نوفّر سيارة دفع رباعي كبيرة أو فان ليسافر الجميع معاً مع الأمتعة — سيارة واحدة وسائق واحد من مكة إلى فندقك في المدينة، مع إمكانية التوقف عند ميقات ذي الحليفة عند الطلب وتوقفات للصلاة والراحة على الطريق.",
    waPrefill: `السلام عليكم، نقل عمرة — من مكة إلى المدينة المنورة.\n• التاريخ والوقت: \n• عدد الركاب (كبار / أطفال): \n• الأمتعة: \n• نوع السيارة (سيدان / SUV / فان): \n• فندق المدينة: `,
    emailSubject: "طلب عرض سعر لنقل مجموعة عمرة — من مكة إلى المدينة",
    emailBody: `مرحباً فريق تاكسي السعودية،\n\nنرغب بعرض سعر مكتوب لنقل معتمرين من مكة المكرمة إلى المدينة المنورة.\n\n• اسم الوكالة / المجموعة: \n• اسم جهة الاتصال: \n• تاريخ الرحلة: \n• عدد المعتمرين (كبار / أطفال): \n• الأمتعة: \n• السيارات المطلوبة (SUV / فان): \n• فندق المدينة: \n\nيرجى تأكيد سعر ثابت قبل الحجز.\n\nشكراً لكم.`,
  },
  "jeddah-airport-to-makkah": {
    heading: "وصول للعمرة كعائلة أو مجموعة؟",
    intro:
      "للعائلات والمجموعات نوفّر سيارة دفع رباعي كبيرة أو فان ليسافر الجميع معاً مع الأمتعة — سيارة واحدة وسائق واحد من مطار جدة إلى مكة المكرمة. استقبال في صالة الوصول، ومتابعة للرحلة الجوية، وتوقف عند الميقات لارتداء الإحرام عند الطلب.",
    waPrefill: `السلام عليكم، نقل عمرة — من مطار جدة إلى مكة المكرمة.\n• رقم الرحلة ووقت الوصول: \n• عدد الركاب (كبار / أطفال): \n• الأمتعة: \n• نوع السيارة (سيدان / SUV / فان): \n• توقف عند الميقات للإحرام؟: `,
    emailSubject: "طلب عرض سعر لنقل مجموعة عمرة — من مطار جدة إلى مكة",
    emailBody: `مرحباً فريق تاكسي السعودية،\n\nنرغب بعرض سعر مكتوب لنقل معتمرين من مطار جدة إلى مكة المكرمة.\n\n• اسم الوكالة / المجموعة: \n• اسم جهة الاتصال: \n• تاريخ الوصول ورقم الرحلة: \n• عدد المعتمرين (كبار / أطفال): \n• الأمتعة: \n• السيارات المطلوبة (SUV / فان): \n• توقف عند الميقات للإحرام؟: \n\nيرجى تأكيد سعر ثابت قبل الحجز.\n\nشكراً لكم.`,
  },
  "riyadh-to-makkah": {
    heading: "مجموعة عمرة من الرياض إلى مكة؟",
    intro:
      "للعائلات ومجموعات العمرة نوفّر سيارة دفع رباعي كبيرة أو فان ليسافر الجميع معاً مع الأمتعة على الطريق الطويل من الرياض — سيارة واحدة وسائق واحد، مع توقف عند ميقات قرن المنازل للقادمين من نجد وتوقفات للصلاة والراحة.",
    waPrefill: `السلام عليكم، نقل عمرة — من الرياض إلى مكة المكرمة.\n• التاريخ والوقت: \n• عدد الركاب (كبار / أطفال): \n• الأمتعة: \n• نوع السيارة (سيدان / SUV / فان): \n• توقف عند الميقات للإحرام؟: `,
    emailSubject: "طلب عرض سعر لنقل مجموعة عمرة — من الرياض إلى مكة",
    emailBody: `مرحباً فريق تاكسي السعودية،\n\nنرغب بعرض سعر مكتوب لنقل معتمرين من الرياض إلى مكة المكرمة.\n\n• اسم الوكالة / المجموعة: \n• اسم جهة الاتصال: \n• تاريخ الرحلة: \n• عدد المعتمرين (كبار / أطفال): \n• الأمتعة: \n• السيارات المطلوبة (SUV / فان): \n• توقف عند الميقات للإحرام؟: \n\nيرجى تأكيد سعر ثابت قبل الحجز.\n\nشكراً لكم.`,
  },
};

// Reusable RTL Arabic route page — mirrors the curated
// app/ar/routes/jeddah-airport-to-makkah page so every Arabic route reads and
// converts identically. Prices/cities/distance come from ROUTES_DATA (Arabic
// fields already present); only the bespoke copy (badge, intro, TLDR, why-us,
// FAQs) is passed in per slug to keep each page genuinely useful, not thin.
export function ArabicRoutePage({ content }: { content: ArabicRouteContent }) {
  const route = ROUTES_DATA.find((r) => r.slug === content.slug);
  if (!route) return null;

  const h1 = `تاكسي من ${route.fromCityAr} إلى ${route.toCityAr}`;
  const arPath = `/ar/routes/${content.slug}`;
  const arCorporate = AR_CORPORATE[content.slug] ?? AR_ALULA_CORPORATE[content.slug];
  const arUmrah = AR_UMRAH[content.slug];

  const waMessage = encodeURIComponent(
    `السلام عليكم، أرغب بحجز تاكسي من ${route.fromCityAr} إلى ${route.toCityAr}.\n\n• التاريخ والوقت: \n• عدد الركاب والأمتعة: \n• نوع السيارة: `,
  );

  // Airport-intent section + FAQs (Riyadh → DOH / DMM), added 2026-10-09.
  const airport = airportView(content.slug, "ar");
  const faqs = withPriceFaq(content.slug, [...content.faqs, ...(airport?.faqs ?? [])], `من ${route.fromCityAr} إلى ${route.toCityAr}`, true);
  const related = relatedArRoutes(content.slug);

  return (
    <div dir="rtl" className="min-h-screen bg-[#FAFAF7] text-[#1C1C1C] pb-24" lang="ar">
      <JsonLd
        data={[
          serviceSchema({
            name: h1,
            description: route.descriptionAr,
            path: arPath,
            serviceType: "Taxi Service",
            areaServed: [route.fromCityAr, route.toCityAr],
          }),
          faqSchema(faqs),
          speakableSchema({ path: arPath }),
        ]}
      />

      <Breadcrumbs
        items={[
          { name: "الرئيسية", href: "/ar" },
          { name: "الرحلات", href: "/routes" },
          { name: h1, href: arPath },
        ]}
      />

      {/* HERO */}
      <section className="section-container max-w-5xl pt-32 pb-12 text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#C9A84C]/30 bg-[#C9A84C]/10 px-4 py-1.5 text-[0.65rem] font-bold text-[#16A34A] mb-6">
          {content.badge}
        </span>
        <h1 className="font-heading text-3xl md:text-5xl font-bold leading-tight mb-6">{h1}</h1>
        <p className="max-w-2xl mx-auto text-sm md:text-base text-[#6B7280] leading-relaxed mb-8">
          {route.descriptionAr} {content.introExtra}
        </p>

        <div id="speakable-summary" className="max-w-2xl mx-auto mb-10 text-right">
          <TLDRSummary answer={content.tldrAnswer} facts={withPriceFact(content.slug, content.tldrFacts, true)} />
        </div>
        <div className="mx-auto mb-10 max-w-2xl empty:hidden">
          <RouteFromPrice slug={content.slug} from={route.fromCityAr} to={route.toCityAr} locale="ar" />
        </div>

        <div className="flex flex-wrap justify-center gap-4">
          <a
            href={`${contactConfig.whatsappLink}?text=${waMessage}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary btn-lg"
          >
            احجز عبر واتساب
          </a>
          <Link
            href="/book"
            className="btn btn-secondary btn-lg"
          >
            احجز الآن أونلاين
          </Link>
        </div>
      </section>

      {/* نموذج طلب عرض سعر — سهل التعبئة، يُحوّل إلى واتساب مع تعبئة الرحلة مسبقاً */}
        <section id="route-quote" className="section-container max-w-2xl pb-4 text-right">
          <h2 className="font-heading text-2xl font-bold mb-2 text-center">احصل على عرض سعر رحلتك الخاصة</h2>
          <p className="text-center text-xs sm:text-sm text-[#6B7280] leading-relaxed mb-6">
            أدخل بعض التفاصيل ونؤكد لك سعراً ثابتاً عبر واتساب — نقل خاص من الباب إلى الباب مع سائق محترف. بدون عدّاد وبدون تسعير متغيّر.
          </p>
          <WhatsAppQuoteForm defaultPickup={route.fromCityAr} defaultDropoff={route.toCityAr} forceLocale="ar" />
        </section>

      {/* VEHICLES */}
      <section className="section-container max-w-5xl py-16 border-t border-[#C9A84C]/10">
        <h2 className="font-heading text-2xl font-bold mb-2 text-center">خيارات السيارات والأسعار التقديرية</h2>
        <p className="text-center text-[0.7rem] text-[#6B7280] mb-8">
          * أسعار تقديرية — السعر النهائي يُؤكد عبر واتساب أو البريد الإلكتروني.
        </p>
        <div className="grid sm:grid-cols-2 gap-4">
          {VEHICLES.map((v) => (
            <div key={v.key} className="bg-white border border-[#16A34A]/12 rounded-2xl p-6 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">{v.nameAr}</h3>
                <p className="text-[0.7rem] text-[#6B7280] mt-1">{v.pax}</p>
              </div>
              <p className="font-heading text-sm font-bold text-[#16A34A] whitespace-nowrap">السعر عبر واتساب</p>
            </div>
          ))}
        </div>
      </section>

      {/* WHY US */}
      <section className="section-container max-w-5xl py-16 border-t border-[#C9A84C]/10">
        <h2 className="font-heading text-2xl font-bold mb-8 text-center">لماذا تختار تاكسي السعودية</h2>
        <div className="grid sm:grid-cols-2 gap-6">
          {content.whyUs.map((f) => (
            <div key={f.title} className="rounded-2xl border border-[#16A34A]/12 bg-white p-5">
              <h3 className="font-bold text-sm mb-2">{f.title}</h3>
              <p className="text-xs text-[#6B7280] leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* نقل مجموعات العمرة والعائلات (المسار B) — لممرات المعتمرين */}
      {arUmrah && (
        <section className="section-container max-w-4xl py-12">
          <div className="rounded-3xl border border-[#16A34A]/15 bg-[#0F172A] p-8 text-white">
            <div className="max-w-2xl space-y-4">
              <span className="inline-flex items-center rounded-full bg-[#FACC15]/15 border border-[#FACC15]/30 px-3 py-1 text-[0.65rem] font-bold text-[#FACC15]">
                نقل مجموعات العمرة والعائلات
              </span>
              <h2 className="font-heading text-2xl font-bold">{arUmrah.heading}</h2>
              <p className="text-xs sm:text-sm text-white/75 leading-relaxed">{arUmrah.intro}</p>
              <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                تنظّمون لمجموعة عمرة أو عبر وكالة سفر؟ أرسلوا التفاصيل وعدد الأفراد ونجهّز لكم عمليات النقل بنقطة تواصل واحدة وعرض سعر مكتوب.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <a
                  href={`${contactConfig.whatsappLink}?text=${encodeURIComponent(arUmrah.waPrefill)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                >
                  نقل المجموعة عبر واتساب
                </a>
                <a
                  href={`mailto:${contactConfig.email}?subject=${encodeURIComponent(arUmrah.emailSubject)}&body=${encodeURIComponent(arUmrah.emailBody)}`}
                  className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/5 px-6 py-3 text-xs font-bold text-white hover:bg-white/15 transition-all"
                >
                  راسلنا لاستفسار المجموعة
                </a>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* جولة العلا الخاصة ليوم كامل (المسار B) — بعد زيارة المدينة */}
      {content.slug === "madinah-to-alula" && (
        <section className="section-container max-w-4xl py-12">
          <div className="rounded-3xl border border-[#16A34A]/15 bg-[#0F172A] p-8 text-white">
            <div className="max-w-2xl space-y-4">
              <span className="inline-flex items-center rounded-full bg-[#FACC15]/15 border border-[#FACC15]/30 px-3 py-1 text-[0.65rem] font-bold text-[#FACC15]">
                جولة العلا الخاصة ليوم كامل
              </span>
              <h2 className="font-heading text-2xl font-bold">حوّل الرحلة إلى يوم كامل في العلا</h2>
              <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                معظم الزوار لا يريدون توصيلاً باتجاه واحد فقط، بل يوماً كاملاً في العلا. احجز سيارة خاصة بالساعة مع سائقك ينتظرك بين المواقع: الحِجر (مدائن صالح) ودادان والبلدة القديمة وجبل الفيل، ثم العودة إلى المدينة أو إلى فندقك في العلا. سيارات مريحة ومكيّفة للعائلات والمجموعات الصغيرة، بسعر ثابت وبدون عدّاد.
              </p>
              <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                تنظّمون لمجموعة أو عبر وكالة سفر؟ أرسلوا التواريخ وعدد الأفراد ونجهّز لكم برنامجاً خاصاً بسائق واحد لليوم كامل.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <a
                  href={`${contactConfig.whatsappLink}?text=${encodeURIComponent(
                    `السلام عليكم، أرغب بجولة خاصة ليوم كامل في العلا انطلاقاً من المدينة.\n• التاريخ: \n• عدد الركاب: \n• نوع السيارة (سيدان / SUV / فان): \n• المواقع (الحِجر / دادان / البلدة القديمة / جبل الفيل): \n• العودة في نفس اليوم أم مبيت؟: `,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                >
                  خطّط ليوم العلا عبر واتساب
                </a>
                <a
                  href={`mailto:${contactConfig.email}?subject=${encodeURIComponent(
                    "استفسار عن جولة خاصة في العلا — من المدينة",
                  )}&body=${encodeURIComponent(
                    `مرحباً فريق تاكسي السعودية،\n\nنرغب بسيارة خاصة لجولة يوم كامل في العلا انطلاقاً من المدينة.\n\n• اسم جهة الاتصال: \n• تاريخ الرحلة: \n• عدد الركاب: \n• السيارة المفضّلة (سيدان / SUV / فان): \n• المواقع المطلوبة (الحِجر / دادان / البلدة القديمة / جبل الفيل): \n• العودة إلى المدينة في نفس اليوم أم مبيت في العلا؟: \n\nيرجى تأكيد سعر ثابت قبل الحجز.\n\nشكراً لكم.`,
                  )}`}
                  className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/5 px-6 py-3 text-xs font-bold text-white hover:bg-white/15 transition-all"
                >
                  راسلنا لاستفسار الجولة
                </a>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* تنقلات الشركات (المسار B) — للمسارات ذات طابع الأعمال */}
      {arCorporate && (
        <section className="section-container max-w-4xl py-12">
          <div className="rounded-3xl border border-[#16A34A]/15 bg-[#0F172A] p-8 text-white">
            <div className="max-w-2xl space-y-4">
              <span className="inline-flex items-center rounded-full bg-[#FACC15]/15 border border-[#FACC15]/30 px-3 py-1 text-[0.65rem] font-bold text-[#FACC15]">
                تنقلات الشركات والوفود
              </span>
              <h2 className="font-heading text-2xl font-bold">{arCorporate.heading}</h2>
              <p className="text-xs sm:text-sm text-white/75 leading-relaxed">{arCorporate.intro}</p>
              <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                تُصدر فواتير حجوزات الشركات عبر شريكنا المشغّل المرخّص في السعودية، لتحصل على فاتورة ضريبية نظامية. أرسل اسم شركتك والرقم الضريبي ومرجع أمر الشراء مع طلبك وسنؤكد تفاصيل الفوترة قبل إتمام الحجز.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <a
                  href={`${contactConfig.whatsappLink}?text=${encodeURIComponent(arCorporate.waPrefill)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                >
                  عرض سعر الشركات عبر واتساب
                </a>
                <a
                  href={`mailto:${contactConfig.email}?subject=${encodeURIComponent(arCorporate.emailSubject)}&body=${encodeURIComponent(arCorporate.emailBody)}`}
                  className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/5 px-6 py-3 text-xs font-bold text-white hover:bg-white/15 transition-all"
                >
                  راسل قسم الشركات
                </a>
              </div>
            </div>
          </div>
        </section>
      )}

      {airport && (
        <div className="section-container max-w-4xl py-8">
          <AirportTransferSection data={airport} path={arPath} locale="ar" />
        </div>
      )}

      {content.slug === "riyadh-to-al-qassim-airport" && (
        <div className="section-container max-w-4xl py-12">
          <QassimAirportSections locale="ar" />
        </div>
      )}

      {(content.slug === "makkah-to-madinah" || content.slug === "madinah-to-makkah") && (
        <div className="section-container max-w-4xl py-12">
          <HolyCitySections locale="ar" dir={content.slug} />
        </div>
      )}

      {(content.slug === "jeddah-to-madinah" || content.slug === "madinah-to-jeddah") && (
        <div className="section-container max-w-4xl py-12">
          <JeddahMadinahSections locale="ar" dir={content.slug} />
        </div>
      )}

      {/* FAQ */}
      <section className="section-container max-w-4xl py-16 border-t border-[#C9A84C]/10">
        <h2 className="font-heading text-2xl font-bold mb-10 text-center">الأسئلة الشائعة</h2>
        <div className="space-y-4">
          {faqs.map((f) => (
            <div key={f.question} className="bg-white border border-[#16A34A]/12 rounded-2xl p-6">
              <h3 className="font-bold text-sm mb-2">{f.question}</h3>
              <p className="text-xs text-[#6B7280] leading-relaxed">{f.answer}</p>
            </div>
          ))}
        </div>
      </section>

      {AR_ALULA_ROUTE_SLUGS.includes(content.slug) && <AlulaRouteNavAr slug={content.slug} />}

      {arHubsForRoute(content.slug).length > 0 && (
        <section className="section-container max-w-4xl py-12 border-t border-[#C9A84C]/10">
          <h2 className="font-heading text-xl font-bold mb-6 text-center">النقل الخاص في المدينة</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {arHubsForRoute(content.slug).map((h) => (
              <Link
                key={h.key}
                href={h.href}
                className="flex min-h-[44px] flex-col justify-center rounded-xl border border-[#16A34A]/12 bg-white px-4 py-3 text-sm text-[#1C1C1C] hover:border-[#16A34A]/35 hover:text-[#16A34A] transition-colors"
              >
                <span className="font-bold">تاكسي ونقل خاص في {h.name}</span>
                <span className="mt-0.5 text-xs text-[#6B7280]">{h.blurb}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="section-container max-w-4xl py-12 border-t border-[#C9A84C]/10">
          <h2 className="font-heading text-xl font-bold mb-6 text-center">مسارات ذات صلة</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {related.map((r) => (
              <Link
                key={r.slug}
                href={`/ar/routes/${r.slug}`}
                className="flex min-h-[44px] items-center rounded-xl border border-[#16A34A]/12 bg-white px-4 py-3 text-sm font-medium text-[#1C1C1C] hover:border-[#16A34A]/35 hover:text-[#16A34A] transition-colors"
              >
                {r.label}
              </Link>
            ))}
          </div>
          {AR_HUB_LINKS[content.slug] && (
            <p className="mt-6 text-center">
              <Link
                href={AR_HUB_LINKS[content.slug].href}
                className="inline-flex min-h-[44px] items-center text-sm font-bold text-[#16A34A] hover:underline"
              >
                {AR_HUB_LINKS[content.slug].label}
              </Link>
            </p>
          )}
        </section>
      )}

      {/* RELATED */}
      <section className="section-container max-w-4xl py-12 border-t border-[#C9A84C]/10 text-center">
        <p className="text-sm text-[#6B7280] mb-4">تحتاج مساراً آخر أو معلومات إضافية؟</p>
        <div className="flex flex-wrap justify-center gap-4 text-xs font-bold text-[#16A34A]">
          <Link href="/routes" className="hover:underline">
            جميع رحلات التاكسي في السعودية
          </Link>
          <Link href="/ar/faq" className="hover:underline">
            الأسئلة الشائعة
          </Link>
          <Link href="/ar/pricing" className="hover:underline">
            الأسعار
          </Link>
          <a href={contactConfig.whatsappLink} target="_blank" rel="noopener noreferrer" className="hover:underline">
            تواصل معنا عبر واتساب
          </a>
        </div>
      </section>
    </div>
  );
}
