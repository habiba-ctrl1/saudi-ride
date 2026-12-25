// Arabic side of the enquiry reader (used by parse-enquiry.ts). Pure, rule-based: it reports only what the text says.
// Places are written in English when we know them, because the quotation PDF and the Pricing Book use English names.

const L = "\u0621-\u064A"; // Arabic letters
const END = `(?![${L}])`; // end of an Arabic word (\b does not work for Arabic)
const START = `(?<![${L}])`;

/** ٠١٢ / ۰۱۲ -> 012, removes vowel marks and invisible direction marks. Safe for any language. */
export function normalizeDigits(s: string): string {
  return s
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/[\u064B-\u0652\u0640\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "")
    .replace(/[\u00A0\u202F]/g, " ")
    .replace(/،/g, ",").replace(/؛/g, ";").replace(/؟/g, "?");
}
/** أ إ آ -> ا, ى -> ي, ة -> ه, so spelling variants match. Length is unchanged. */
const fold = (s: string) => s.replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي");

export const hasArabic = (s: string) => new RegExp(`[${L}]{2,}`).test(s);

const PLACES: [string, string][] = ([
  ["مطار الملك خالد الدولي", "King Khalid International Airport (RUH), Riyadh"], ["مطار الملك خالد", "King Khalid International Airport (RUH), Riyadh"],
  ["مطار الملك عبدالعزيز الدولي", "King Abdulaziz International Airport (JED), Jeddah"], ["مطار الملك عبدالعزيز", "King Abdulaziz International Airport (JED), Jeddah"], ["مطار الملك عبد العزيز", "King Abdulaziz International Airport (JED), Jeddah"],
  ["مطار الملك فهد الدولي", "King Fahd International Airport (DMM), Dammam"], ["مطار الملك فهد", "King Fahd International Airport (DMM), Dammam"],
  ["مطار الامير محمد بن عبدالعزيز", "Prince Mohammad bin Abdulaziz Airport (MED), Madinah"],
  ["مطار الرياض", "Riyadh Airport (RUH)"], ["مطار جده", "Jeddah Airport (JED)"], ["مطار الدمام", "Dammam Airport (DMM)"], ["مطار المدينه المنوره", "Madinah Airport (MED)"], ["مطار المدينه", "Madinah Airport (MED)"],
  ["مطار الطايف", "Taif Airport (TIF)"], ["مطار حمد الدولي", "Hamad International Airport (DOH), Doha"], ["مطار حمد", "Hamad International Airport (DOH), Doha"], ["مطار الدوحه", "Hamad International Airport (DOH), Doha"],
  ["مطار دبي", "Dubai Airport (DXB)"], ["مطار البحرين", "Bahrain Airport (BAH)"], ["مطار الكويت", "Kuwait Airport (KWI)"], ["مطار العلا", "AlUla Airport (ULH)"],
  ["المسجد الحرام", "Masjid al-Haram, Makkah"], ["الحرم المكي", "Masjid al-Haram, Makkah"], ["المسجد النبوي", "Masjid an-Nabawi, Madinah"], ["الحرم النبوي", "Masjid an-Nabawi, Madinah"], ["برج الساعه", "Clock Tower, Makkah"],
  ["مكه المكرمه", "Makkah"], ["مكه", "Makkah"], ["المدينه المنوره", "Madinah"], ["المدينه", "Madinah"], ["الرياض", "Riyadh"], ["جده", "Jeddah"], ["الدمام", "Dammam"], ["الخبر", "Al Khobar"], ["الظهران", "Dhahran"],
  ["الجبيل", "Jubail"], ["الاحساء", "Al Ahsa"], ["الهفوف", "Hofuf"], ["القطيف", "Qatif"], ["الطايف", "Taif"], ["ينبع", "Yanbu"], ["تبوك", "Tabuk"], ["نيوم", "NEOM"], ["العلا", "AlUla"], ["ابها", "Abha"], ["خميس مشيط", "Khamis Mushait"],
  ["جازان", "Jazan"], ["جيزان", "Jazan"], ["نجران", "Najran"], ["الباحه", "Al Baha"], ["حايل", "Hail"], ["القصيم", "Qassim"], ["بريده", "Buraydah"], ["عنيزه", "Unaizah"], ["رابغ", "Rabigh"], ["الخرج", "Al Kharj"], ["الدرعيه", "Diriyah"],
  ["حفر الباطن", "Hafar Al Batin"], ["الخفجي", "Khafji"], ["عرعر", "Arar"], ["سكاكا", "Sakaka"], ["الجوف", "Al Jouf"], ["بدر", "Badr"],
  ["جسر الملك فهد", "King Fahd Causeway"], ["منفذ سلوي", "Salwa border"], ["سلوي", "Salwa"], ["ابو سمره", "Abu Samra border"], ["البطحاء", "Batha border"],
  ["قطر", "Qatar"], ["الدوحه", "Doha"], ["البحرين", "Bahrain"], ["المنامه", "Manama"], ["الكويت", "Kuwait"], ["الامارات", "UAE"], ["دبي", "Dubai"], ["ابوظبي", "Abu Dhabi"], ["ابو ظبي", "Abu Dhabi"], ["الشارقه", "Sharjah"],
  ["عمان الاردن", "Amman, Jordan"], ["الاردن", "Jordan"], ["مسقط", "Muscat"],
  ["محطه القطار", "Train station"], ["محطه قطار الحرمين", "Haramain Train Station"], ["المطار", "Airport"], ["مطار", "Airport"], ["فندق", "Hotel"], ["الفندق", "Hotel"], ["حي", "district"], ["شارع", "street"],
] as [string, string][]).sort((a, b) => b[0].length - a[0].length);

/** "مطار الرياض" -> "Riyadh Airport (RUH)". Words we do not know stay in Arabic (the PDF can print them). */
export function translatePlace(s: string): { text: string; full: boolean } {
  let t = fold(s).replace(/\s+/g, " ").trim();
  let kept = s.replace(/\s+/g, " ").trim();
  if (kept.length !== t.length) kept = t;
  for (const [ar, en] of PLACES) {
    const re = new RegExp(`${START}${ar}${END}`);
    for (let m = re.exec(t); m; m = re.exec(t)) {
      kept = `${kept.slice(0, m.index)}${en}${kept.slice(m.index + ar.length)}`;
      t = `${t.slice(0, m.index)}${en}${t.slice(m.index + ar.length)}`;
    }
  }
  const text = kept.replace(/\s+/g, " ").replace(/^[\s,.:\-]+|[\s,.:\-]+$/g, "").trim();
  return { text, full: !hasArabic(text) };
}

// ── route ───────────────────────────────────────────────────────────────────────────────────────
const STOP = `(?:يوم|بتاريخ|تاريخ|الساعه|ساعه|غدا|بكره|بكرا|اليوم|الليله|بعد|عدد|لعدد|و?معنا|و?معي|و?معاي|و?عندنا|و?عندي|كم|بكم|سعر|السعر|السياره|سياره|ونحن|واحنا|نحن|احنا|ذهاب|رايح|لو|اذا|الله|شكرا|ان شاء|في|علي|مع|لشخص|لشخصين|صباحا|مساء|الصبح|العصر|المغرب|الظهر|الفجر|العشاء|موعد|وقت|ممكن|ارجو|من فضلك|ثم|والعوده|والرجوع|يناير|فبراير|مارس|ابريل|مايو|يونيو|يوليو|اغسطس|سبتمبر|اكتوبر|نوفمبر|ديسمبر)`;
const cutPlace = (s: string) => {
  const t = fold(s);
  const m = new RegExp(`\\s+(?:${STOP}${END}|\\d)`).exec(t);
  return (m ? s.slice(0, m.index) : s).replace(/^[\s:,\-–]+|[\s.,;:!?\-–]+$/g, "").trim();
};

export function arabicRoute(raw: string): { pickup: string | null; dropoff: string | null; unknown: string[] } {
  const f = fold(raw);
  const unknown: string[] = [];
  const out = (s: string | null | undefined) => {
    const c = s ? cutPlace(s) : "";
    if (c.length < 2) return null;
    const t = translatePlace(c);
    if (!t.full) unknown.push(t.text);
    return t.text;
  };
  const label = (names: string) => {
    const m = new RegExp(`(?:^|\\n|[,;•*\\-]\\s*)\\s*(?:${names})\\s*[:\\-–]\\s*([^\\n,;]{2,80})`).exec(f);
    return m ? raw.slice(m.index + m[0].length - m[1].length, m.index + m[0].length) : null;
  };
  const pickup = out(label("مكان الاستقبال|مكان الاستلام|موقع الاستقبال|موقع الاستلام|نقطه الانطلاق|الانطلاق|الاستقبال|مكان الركوب|من"));
  const dropoff = out(label("الي|الوجهه|وجهه الوصول|مكان الوصول|مكان التوصيل|موقع التوصيل|الوصول|التوصيل"));
  if (pickup && dropoff) return { pickup, dropoff, unknown };
  // "من جدة إلى مكة" / "من المطار لمكة" / "من الرياض للدوحة"
  const m = new RegExp(`${START}من\\s+([^\\n,.;!?]{2,60}?)\\s+(?:الي|حتي|لحد|لين|و?الي)\\s+([^\\n,.;!?]{2,60})`).exec(f);
  if (m) {
    const a = m.index + m[0].indexOf(m[1], 3);
    const b = m.index + m[0].length - m[2].length;
    return { pickup: pickup ?? out(raw.slice(a, a + m[1].length)), dropoff: dropoff ?? out(raw.slice(b, b + m[2].length)), unknown };
  }
  const m2 = new RegExp(`${START}من\\s+([^\\n,.;!?]{2,60}?)\\s+(لل?)([${L}][^\\n,.;!?]{1,60})`).exec(f);
  if (m2) return { pickup: pickup ?? out(m2[1]), dropoff: dropoff ?? out(`${m2[2] === "لل" ? "ال" : ""}${m2[3]}`), unknown };
  return { pickup, dropoff, unknown };
}

// ── date and time ───────────────────────────────────────────────────────────────────────────────
const MONTHS: [string, number][] = [["يناير", 1], ["كانون الثاني", 1], ["فبراير", 2], ["شباط", 2], ["مارس", 3], ["اذار", 3], ["ابريل", 4], ["نيسان", 4], ["مايو", 5], ["ايار", 5], ["يونيو", 6], ["حزيران", 6], ["يوليو", 7], ["تموز", 7], ["اغسطس", 8], ["سبتمبر", 9], ["ايلول", 9], ["اكتوبر", 10], ["تشرين الاول", 10], ["نوفمبر", 11], ["تشرين الثاني", 11], ["ديسمبر", 12], ["كانون الاول", 12]];
const HIJRI: [string, number][] = [["محرم", 1], ["صفر", 2], ["ربيع الاول", 3], ["ربيع الثاني", 4], ["ربيع الاخر", 4], ["جمادي الاولي", 5], ["جمادي الثانيه", 6], ["جمادي الاخره", 6], ["رجب", 7], ["شعبان", 8], ["رمضان", 9], ["شوال", 10], ["ذو القعده", 11], ["ذي القعده", 11], ["ذو الحجه", 12], ["ذي الحجه", 12]];
const DAYS_AR: [string, number][] = [["الاحد", 0], ["الاثنين", 1], ["الثلاثاء", 2], ["الاربعاء", 3], ["الخميس", 4], ["الجمعه", 5], ["السبت", 6]];

export type ArDate = { d: number; m: number; y: number | null } | { iso: string; note: string };

const isoPlus = (base: Date, days: number) => new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + days)).toISOString().slice(0, 10);

/** Next Gregorian day that is `d` of Hijri month `m` (Umm al-Qura calendar), looking up to 13 months ahead. */
function hijriToIso(d: number, m: number, base: Date): string | null {
  const fmt = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", timeZone: "UTC" });
  for (let i = 0; i < 390; i++) {
    const day = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + i));
    const p = Object.fromEntries(fmt.formatToParts(day).map((x) => [x.type, x.value]));
    if (+p.day === d && +p.month === m) return day.toISOString().slice(0, 10);
  }
  return null;
}

/** `base` = the day the message was written (or today). */
export function arabicDate(raw: string, base: Date): ArDate | null {
  const f = fold(raw);
  for (const [name, n] of MONTHS) {
    const m = new RegExp(`(\\d{1,2})\\s*(?:من\\s+)?(?:شهر\\s+)?${name}${END}(?:\\s*,?\\s*(\\d{4}))?`).exec(f);
    if (m) return { d: +m[1], m: n, y: m[2] ? +m[2] : null };
  }
  for (const [name, n] of HIJRI) {
    const m = new RegExp(`(\\d{1,2})\\s*(?:من\\s+)?(?:شهر\\s+)?${name}${END}`).exec(f);
    if (m) {
      const iso = hijriToIso(+m[1], n, base);
      if (iso) return { iso, note: `Hijri date "${m[0].trim()}" converted to ${iso}. Please confirm it with the customer.` };
    }
  }
  const said = (iso: string, w: string) => ({ iso, note: `Customer wrote "${w}". Read as ${iso}, please confirm.` });
  let m = new RegExp(`${START}بعد\\s*(?:بكره|بكرا|غد|غدا)${END}`).exec(f);
  if (m) return said(isoPlus(base, 2), m[0]);
  m = new RegExp(`${START}(?:بكره|بكرا|غدا|غد)${END}`).exec(f);
  if (m) return said(isoPlus(base, 1), m[0]);
  for (const [name, n] of DAYS_AR) {
    m = new RegExp(`${START}(?:يوم\\s+)?${name}${END}`).exec(f);
    if (m) return said(isoPlus(base, ((n - base.getUTCDay() + 7) % 7) || 7), m[0]);
  }
  m = new RegExp(`${START}(?:اليوم|الليله)${END}`).exec(f);
  if (m) return said(isoPlus(base, 0), m[0]);
  return null;
}

export function arabicTime(raw: string): { time: string | null; note?: string } {
  const f = fold(raw);
  const AM = "صباحا|الصباح|الصبح|فجرا|الفجر|ص";
  const PM = "مساء|المساء|العصر|عصرا|الظهر|ظهرا|المغرب|العشاء|ليلا|الليل|بالليل|م";
  const m = new RegExp(`(?:الساعه\\s*)?(?<![\\d/.\\-])(\\d{1,2})(?:[:.](\\d{2}))?\\s*(ونصف|والنصف|ونص|وربع|والربع)?\\s*(?:في\\s+)?(${AM}|${PM})${END}`).exec(f);
  const mins = (mm?: string, part?: string) => (mm ? +mm : part ? (/ربع/.test(part) ? 15 : 30) : 0);
  if (m && +m[1] >= 1 && +m[1] <= 23) {
    let h = +m[1];
    const pm = new RegExp(`^(?:${PM})$`).test(m[4]);
    const night = /ليل/.test(m[4]);
    if (h <= 12) {
      if (night && (h === 12 || h <= 4)) h = h === 12 ? 0 : h; // 12 or 1-4 "at night" is after midnight
      else if (/ظهر/.test(m[4]) && h === 11) h = 11;
      else if (pm && h < 12) h += 12;
      else if (!pm && h === 12) h = 0;
    }
    const mm = mins(m[2], m[3]);
    if (mm < 60) return { time: `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}` };
  }
  const c = new RegExp(`الساعه\\s*:?\\s*(\\d{1,2})(?:[:.](\\d{2}))?`).exec(f);
  if (c && +c[1] <= 23) {
    const mm = mins(c[2]);
    if (+c[1] > 12 || +c[1] === 0) return { time: `${String(+c[1]).padStart(2, "0")}:${String(mm).padStart(2, "0")}` };
    return { time: null, note: `Time "${c[0].trim()}" does not say morning or evening. Ask the customer.` };
  }
  return { time: null };
}

// ── people, bags, car, trip type, name, price ───────────────────────────────────────────────────
const NUM: Record<string, number> = { "واحد": 1, "ثلاثه": 3, "ثلاث": 3, "اربعه": 4, "اربع": 4, "خمسه": 5, "خمس": 5, "سته": 6, "ست": 6, "سبعه": 7, "سبع": 7, "ثمانيه": 8, "ثمان": 8, "تسعه": 9, "تسع": 9, "عشره": 10, "عشر": 10 };
const NW = `(\\d{1,2}|${Object.keys(NUM).sort((a, b) => b.length - a.length).join("|")})`;
const val = (s: string) => NUM[s] ?? +s;

export function arabicPassengers(raw: string): number | null {
  const f = fold(raw);
  const people = "اشخاص|شخص|ركاب|راكب|انفار|نفر|افراد|فرد|بالغين|بالغ|كبار|مسافرين|معتمرين";
  const m = new RegExp(`${START}${NW}\\s*(?:${people})${END}`).exec(f) ?? new RegExp(`(?:عدد\\s+)?(?:ال)?(?:ركاب|اشخاص|افراد|مسافرين)\\s*[:=\\-]?\\s*${NW}(?![\\d${L}])`).exec(f);
  if (m) { const n = val(m[1]); return n >= 1 && n <= 60 ? n : null; }
  if (new RegExp(`${START}(?:ل)?(?:شخصين|راكبين|نفرين|فردين)${END}`).test(f)) return 2;
  return null;
}

export function arabicLuggage(raw: string): string | null {
  const f = fold(raw);
  const m = new RegExp(`${START}${NW}\\s*(?:شنط|شنطه|شناط|حقايب|حقيبه)${END}`).exec(f) ?? new RegExp(`(?:ال)?(?:شنط|حقايب|امتعه)\\s*[:=\\-]\\s*${NW}`).exec(f);
  if (m) { const n = val(m[1]); return `${n} bag${n === 1 ? "" : "s"}`; }
  if (new RegExp(`${START}(?:شنطتين|حقيبتين)${END}`).test(f)) return "2 bags";
  return null;
}

export function arabicVehicle(raw: string): string | null {
  const f = fold(raw);
  const has = (w: string) => new RegExp(`${START}(?:ال|ب|بال)?(?:${w})${END}`).test(f);
  if (has("باص|حافله|كوستر|باصات")) return "bus";
  if (has("فان|ستاريا|هايس|هاي اس|عايليه|سبع ركاب")) return "van";
  if (has("جمس|جيمس|جي ام سي|يوكن|يوكون|سوبربان|تاهو|دفع رباعي")) return "suv";
  if (has("سيدان|كامري|سوناتا|صغيره")) return "sedan";
  if (has("في اي بي|فخمه|فاخره")) return "limousine"; // "ليموزين" alone means any private-hire car here, so it is not used
  return null;
}

export function arabicTripType(raw: string): string | null {
  const f = fold(raw);
  if (/ذهاب\s*و?\s*(?:عوده|اياب|رجوع|رجعه)|رايح\s*(?:و)?\s*(?:جاي|راجع|راد)|والعوده|والرجوع|روحه\s*و?\s*رجعه/.test(f)) return "round_trip";
  if (/بالساعه|يوم كامل|نصف يوم|سايق خاص لمده/.test(f)) return "hourly";
  if (/مطار|رحله الطيران|رقم الرحله/.test(f)) return "airport_transfer";
  return null;
}

export function arabicName(raw: string): string | null {
  const m = new RegExp(`(?:^|\\n|\\s)(?:الاسم|اسمي|معك|معاك|انا اسمي)\\s*[:\\-]?\\s*([${L}]{2,}(?:[ ][${L}]{2,}){0,2})`).exec(raw);
  if (!m) return null;
  const words = m[1].split(" ");
  const stop = words.findIndex((w) => /^(?:من|الى|إلى|الي|ابي|ابغى|أبغى|اريد|أريد|احتاج|أحتاج|في|عندي|ورقم|رقمي|و)$/.test(w));
  const n = (stop >= 0 ? words.slice(0, stop) : words).join(" ");
  return n.length >= 2 ? n : null;
}

export function arabicPrices(raw: string): string[] {
  return [...fold(raw).matchAll(new RegExp(`(\\d[\\d,]*)\\s*(?:ريال|ر\\.س|رس|﷼|درهم|دينار)`, "g"))].map((m) => m[0].trim());
}
