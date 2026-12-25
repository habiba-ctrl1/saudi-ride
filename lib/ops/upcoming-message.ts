// Client-safe WhatsApp message builders for the Upcoming Leads board (/admin/upcoming).
// Only confirmed business facts are used (CLAUDE.md §17): free cancellation up to 24h before pickup,
// cash to the driver or bank transfer, English- and Arabic-speaking drivers, fixed fare (no meter, no surge),
// flight tracking (confirmed 2026-10-03). No vehicle models, no invented capacities.

import { waMeLink } from "@/lib/wa-business";

export type PriceOption = { label: string; price: number };
export type MsgLang = "en" | "ar";

export type MsgLead = {
  customer_name: string | null;
  pickup: string | null;
  dropoff: string | null;
  trip_date: string | null;
  trip_time: string | null;
  trip_type: string | null;
  passengers: number | null;
  luggage: string | null;
  missing: string[];
};

export const VEHICLE_CHOICES: { key: string; en: string; ar: string }[] = [
  { key: "sedan", en: "Sedan", ar: "سيدان" },
  { key: "suv", en: "SUV", ar: "جي إم سي / SUV" },
  { key: "van", en: "Van", ar: "فان" },
  { key: "bus", en: "Coaster / bus", ar: "كوستر / باص" },
  { key: "limousine", en: "VIP car", ar: "سيارة VIP" },
];

/** Match a free-text vehicle ("GMC", "Suv", "sedan car") to one of the choice keys. */
export function vehicleKey(v: string | null | undefined): string | null {
  const s = (v ?? "").toLowerCase();
  if (!s) return null;
  if (/sedan|camry|car\b|economy/.test(s)) return "sedan";
  if (/suv|gmc|yukon|tahoe|family/.test(s)) return "suv";
  if (/van|staria|hiace|h1/.test(s)) return "van";
  if (/bus|coaster|coach/.test(s)) return "bus";
  if (/vip|limo|luxury/.test(s)) return "limousine";
  return null;
}

export const firstName = (n: string | null | undefined) => (n ?? "").trim().split(/\s+/)[0] || "";

const isAirport = (s: string | null) => /airport|\bRUH\b|\bJED\b|\bDMM\b|\bMED\b|مطار/i.test(s ?? "");

export function fmtTripDate(d: string | null, lang: MsgLang = "en"): string {
  if (!d) return lang === "ar" ? "غير محدد" : "to be confirmed";
  const t = new Date(`${d.slice(0, 10)}T12:00:00`);
  return t.toLocaleDateString(lang === "ar" ? "ar-SA-u-ca-gregory" : "en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

const money = (cur: string, n: number) => `${cur} ${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** The price lines exactly as they stand in the message. */
export function priceLines(options: PriceOption[], currency: string, lang: MsgLang): string {
  return options.length ? options.map((o) => `• ${o.label}: ${money(currency, o.price)}`).join("\n") : lang === "ar" ? "• السعر: —" : "• Price: —";
}
/** Put new price lines into a text the owner already changed by hand. Leaves the text alone when the old lines are gone. */
export const swapPriceLines = (text: string, before: string, after: string) => (text.includes(before) ? text.split(before).join(after) : text);

export function buildQuoteMessage(l: MsgLead, options: PriceOption[], currency: string, lang: MsgLang, extraNote = ""): string {
  const name = firstName(l.customer_name);
  const opts = options.filter((o) => o.label.trim() && Number.isFinite(o.price) && o.price > 0);
  const time = l.trip_time ? ` ${l.trip_time.slice(0, 5)}` : "";
  const round = /round|return/i.test(l.trip_type ?? "");
  const airport = isAirport(l.pickup);

  if (lang === "ar") {
    const trip = [
      l.pickup && `• من: ${l.pickup}`,
      l.dropoff && `• إلى: ${l.dropoff}`,
      `• التاريخ والوقت: ${fmtTripDate(l.trip_date, "ar")}${time}`,
      l.passengers && `• عدد الركاب: ${l.passengers}`,
      l.luggage && `• الأمتعة: ${l.luggage}`,
      round && "• ذهاب وعودة",
    ].filter(Boolean).join("\n");
    const prices = priceLines(opts, currency, lang);
    return [
      `مرحباً ${name}، شكراً لتواصلك مع تاكسي السعودية (Taxi Saudi Arabia).`,
      "",
      "تفاصيل رحلتك:",
      trip,
      "",
      "السعر (سيارة خاصة مع سائق، سعر ثابت بدون عداد):",
      prices,
      "",
      "✓ إلغاء مجاني حتى 24 ساعة قبل موعد الاستقبال",
      "✓ الدفع نقداً للسائق أو بتحويل بنكي",
      "✓ سائقون يتحدثون العربية والإنجليزية",
      airport ? "✓ نتابع رحلتك الجوية في حال تأخرها" : null,
      extraNote.trim() ? `\n${extraNote.trim()}` : null,
      "",
      "أرسل لنا اختيارك وسنؤكد الحجز لك فوراً.",
    ].filter((x) => x !== null).join("\n");
  }

  const trip = [
    l.pickup && `• From: ${l.pickup}`,
    l.dropoff && `• To: ${l.dropoff}`,
    `• Date & time: ${fmtTripDate(l.trip_date)}${time}`,
    l.passengers && `• Passengers: ${l.passengers}`,
    l.luggage && `• Luggage: ${l.luggage}`,
    round && "• Return trip included",
  ].filter(Boolean).join("\n");
  const prices = priceLines(opts, currency, lang);
  return [
    `Hello ${name}, thank you for contacting Taxi Saudi Arabia.`,
    "",
    "Your trip:",
    trip,
    "",
    opts.length > 1 ? "Your options (private car with driver, fixed fare — no meter):" : "Your price (private car with driver, fixed fare — no meter):",
    prices,
    "",
    "✓ Free cancellation up to 24 hours before pickup",
    "✓ Pay cash to the driver or by bank transfer",
    "✓ English- and Arabic-speaking drivers",
    airport ? "✓ We track your flight if it is delayed" : null,
    extraNote.trim() ? `\n${extraNote.trim()}` : null,
    "",
    opts.length > 1 ? "Reply with the option you prefer and we will confirm your booking." : 'Reply "confirm" and we will book it for you.',
  ].filter((x) => x !== null).join("\n");
}

/** Message asking for the details we still need before a price can be given. */
export function buildAskInfoMessage(l: MsgLead, lang: MsgLang): string {
  const name = firstName(l.customer_name);
  const want = new Set(l.missing.map((m) => m.toLowerCase()));
  if (!l.trip_date) want.add("date");
  const en: Record<string, string> = { pickup: "Pickup location", "drop-off": "Drop-off location", date: "Date of travel", time: "Pickup time", passengers: "Number of passengers", vehicle: "Preferred car (sedan, SUV or van)" };
  const ar: Record<string, string> = { pickup: "مكان الاستقبال", "drop-off": "الوجهة", date: "تاريخ الرحلة", time: "وقت الاستقبال", passengers: "عدد الركاب", vehicle: "نوع السيارة المفضل (سيدان، جي إم سي، فان)" };
  const map = lang === "ar" ? ar : en;
  const items = Object.keys(map).filter((k) => want.has(k)).map((k) => `• ${map[k]}`);
  if (!items.length) items.push(lang === "ar" ? "• عدد الأمتعة" : "• Number of bags");
  return lang === "ar"
    ? `مرحباً ${name}، شكراً لتواصلك مع تاكسي السعودية (Taxi Saudi Arabia).\nلنرسل لك السعر الدقيق، نحتاج فقط:\n${items.join("\n")}\n\nوسنرسل لك السعر مباشرة.`
    : `Hello ${name}, thank you for contacting Taxi Saudi Arabia.\nTo send you an exact price, please share:\n${items.join("\n")}\n\nWe will reply with your price straight away.`;
}

/** Short reminder for someone who got a price but has not replied. */
export function buildNudgeMessage(l: MsgLead, priceLine: string | null, lang: MsgLang): string {
  const name = firstName(l.customer_name);
  const route = [l.pickup, l.dropoff].filter(Boolean).join(lang === "ar" ? " إلى " : " to ");
  return lang === "ar"
    ? `مرحباً ${name}، نتابع معك بخصوص رحلتك${route ? ` (${route})` : ""} يوم ${fmtTripDate(l.trip_date, "ar")}.${priceLine ? `\n${priceLine}` : ""}\nهل تود تأكيد الحجز؟ إذا تغير أي شيء أخبرنا وسنحدّث السعر.`
    : `Hello ${name}, just following up on your trip${route ? ` (${route})` : ""} on ${fmtTripDate(l.trip_date)}.${priceLine ? `\n${priceLine}` : ""}\nWould you like us to confirm it? If anything has changed, tell us and we will update the price.`;
}

export function waLinkTo(phone: string, text?: string) {
  return waMeLink(phone, text);
}

/** Guess the message language from the lead's language field or an Arabic name. */
export function guessLang(language: string | null, name: string | null): MsgLang {
  if ((language ?? "").toLowerCase().startsWith("ar")) return "ar";
  if (/[\u0600-\u06FF]/.test(name ?? "")) return "ar";
  return "en";
}

/** The trip date passed before we answered: apologise once and leave the door open. No discounts or promises. */
export function buildRegretMessage(l: Pick<MsgLead, "customer_name" | "pickup" | "dropoff" | "trip_date">, lang: MsgLang): string {
  const name = firstName(l.customer_name);
  const route = [l.pickup, l.dropoff].filter(Boolean).join(lang === "ar" ? " إلى " : " to ");
  return lang === "ar"
    ? `مرحباً${name ? ` ${name}` : ""}، معك تاكسي السعودية (Taxi Saudi Arabia).\n\nنعتذر منك، لم نرَ طلبك${route ? ` (${route})` : ""}${l.trip_date ? ` ليوم ${fmtTripDate(l.trip_date, "ar")}` : ""} إلا متأخراً، ولم نتمكن من خدمتك هذه المرة.\n\nنتمنى أن تكون رحلتك قد تمت بخير. في رحلتك القادمة راسلنا هنا مباشرة وسنرسل لك السعر.\n\nشكراً لتواصلك معنا.`
    : `Hello${name ? ` ${name}` : ""}, this is Taxi Saudi Arabia.\n\nWe are sorry. We saw your request${route ? ` (${route})` : ""}${l.trip_date ? ` for ${fmtTripDate(l.trip_date)}` : ""} too late and could not help you this time.\n\nWe hope your journey went well. For your next trip, please message us here and we will send you a price.\n\nThank you for contacting us.`;
}

/** Text that goes with the quotation PDF. */
export function buildPdfMessage(d: { name: string; ref: string }, lang: MsgLang): string {
  const name = firstName(d.name);
  return lang === "ar"
    ? `مرحباً ${name}، مرفق عرض السعر ${d.ref} من تاكسي السعودية (Taxi Saudi Arabia).\nيرجى مراجعة التفاصيل، وإذا احتجت أي تعديل راسلنا هنا.`
    : `Hello ${name}, please find your quotation ${d.ref} from Taxi Saudi Arabia attached.\nPlease check the details and tell us here if anything needs to change.`;
}

/** After the ride. When Trustpilot sends its own invitation, point to that one: reviews written from it are marked "Verified". */
export function buildReviewMessage(d: { name: string; ref: string; invited: boolean; reviewUrl: string }, lang: MsgLang): string {
  const name = firstName(d.name);
  if (lang === "ar") {
    return `مرحباً ${name}، شكراً لسفرك مع تاكسي السعودية (${d.ref}).\n${d.invited
      ? "أرسلنا الإيصال إلى بريدك الإلكتروني، وستصلك أيضاً دعوة تقييم من Trustpilot. نقدّر رأيك الصادق عبر الرابط الموجود في تلك الدعوة."
      : `نقدّر رأيك الصادق عن الرحلة: ${d.reviewUrl}`}`;
  }
  return `Hello ${name}, thank you for travelling with Taxi Saudi Arabia (${d.ref}).\n${d.invited
    ? "Your receipt is in your email. Trustpilot will also email you an invitation for this trip. We would be grateful for your honest review through the link in that email."
    : `We would be grateful for your honest review of the trip: ${d.reviewUrl}`}`;
}

/** Price was sent, the date is over and they never answered: ask once. */
export function buildPastAskMessage(l: Pick<MsgLead, "customer_name" | "pickup" | "dropoff" | "trip_date">, lang: MsgLang): string {
  const name = firstName(l.customer_name);
  const route = [l.pickup, l.dropoff].filter(Boolean).join(lang === "ar" ? " إلى " : " to ");
  return lang === "ar"
    ? `مرحباً${name ? ` ${name}` : ""}، معك تاكسي السعودية (Taxi Saudi Arabia).\nأرسلنا لك سعر رحلتك${route ? ` (${route})` : ""} ليوم ${fmtTripDate(l.trip_date, "ar")} ولم يصلنا رد منك.\nهل ما زلت تحتاج إلى سيارة؟ أرسل لنا التاريخ الجديد وسنرسل لك السعر.`
    : `Hello${name ? ` ${name}` : ""}, this is Taxi Saudi Arabia.\nWe sent you a price for your trip${route ? ` (${route})` : ""} on ${fmtTripDate(l.trip_date)} and did not hear back.\nDo you still need a ride? Send us the new date and we will send you a price.`;
}
