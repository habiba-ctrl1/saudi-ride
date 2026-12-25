// Run: npx tsx scripts/test-parse-enquiry.ts — checks the chat reader (English + Arabic). No database, no network.
import assert from "node:assert/strict";
import { parseEnquiry, type ParsedEnquiry } from "../lib/ops/parse-enquiry";
import { mailVerdict, stripQuoted } from "../lib/ops/gmail-rules";
import { waBusinessUrl, waDigits } from "../lib/wa-business";

const today = new Date("2026-12-25T09:00:00Z"); // a Friday
let n = 0;
function check(label: string, text: string, want: Partial<ParsedEnquiry>) {
  const b = parseEnquiry(text, today).bookings[0];
  for (const [k, v] of Object.entries(want)) assert.deepEqual(b[k as keyof ParsedEnquiry], v, `${label}: ${k}\n${JSON.stringify(b, null, 1)}`);
  n++;
}

check("AR sentence", "السلام عليكم، أبغى سيارة من مطار الرياض إلى الدوحة يوم ٢٨ ديسمبر الساعة ٥ مساءً، ٤ أشخاص و ٣ شنط، جمس", {
  pickup: "Riyadh Airport (RUH)", dropoff: "Doha", trip_date: "2026-12-28", trip_time: "17:00", passengers: 4, luggage: "3 bags", vehicle: "suv", language: "ar", trip_type: "airport_transfer" });
check("AR labels", "الاسم: محمد العتيبي\nالجوال: 0551234567\nمن: جدة\nإلى: مكة المكرمة\nالتاريخ: 30/12/2026\nالوقت: 10:30 ص\nعدد الركاب: 5\nسيارة عائلية", {
  customer_name: "محمد العتيبي", customer_phone: "+966551234567", pickup: "Jeddah", dropoff: "Makkah", trip_date: "2026-12-30", trip_time: "10:30", passengers: 5, vehicle: "van" });
check("AR tomorrow + لـ", "ابي سياره من الدمام للبحرين بكرة الساعة 9 ونص الصبح لشخصين", { pickup: "Dammam", dropoff: "Bahrain", trip_date: "2026-12-26", trip_time: "09:30", passengers: 2 });
check("AR round trip weekday", "كم سعر ذهاب وعودة من الرياض الى العلا يوم الخميس عدد 6 افراد", { pickup: "Riyadh", dropoff: "AlUla", trip_date: "2026-12-31", trip_type: "round_trip", passengers: 6 });
check("AR unclear time", "من جدة الى الطائف 27 ديسمبر الساعة 8", { pickup: "Jeddah", dropoff: "Taif", trip_time: null });
check("AR unknown district kept", "من حي النرجس الرياض إلى مطار الملك خالد غداً الساعة 11 مساء", { dropoff: "King Khalid International Airport (RUH), Riyadh", trip_time: "23:00", trip_date: "2026-12-26" });
check("AR hijri", "من مكة إلى المدينة المنورة 20 رجب الساعة 2 ظهرا", { pickup: "Makkah", dropoff: "Madinah", trip_date: "2026-12-29", trip_time: "14:00" });
check("PC copy: message date is not the trip date", "[10:15 PM, 12/24/2026] +974 5551 2345: Hi, need a car from Riyadh to Doha tomorrow at 8 am, 3 passengers\n[10:20 PM, 12/24/2026] Taxi Saudi Arabia: SAR 1500", {
  customer_phone: "+97455512345", pickup: "Riyadh", dropoff: "Doha", trip_date: "2026-12-25", trip_time: "08:00", passengers: 3, prior_quote_text: "SAR 1500" });
check("AR PC copy", "[١٠:١٥ م، ٢٤‏/١٢‏/٢٠٢٦] أبو فهد: من الخبر إلى الكويت بعد بكرة الساعة ٧ صباحا", { customer_name: "أبو فهد", pickup: "Al Khobar", dropoff: "Kuwait", trip_date: "2026-12-26", trip_time: "07:00" });
check("Phone export", "24/12/2026, 15:45 - Sara: Pickup: Jeddah Airport\nDrop off: Makkah hotel\n24/12/2026, 15:46 - Sara: 29 Dec 2026 at 14:30, 2 adults, sedan", {
  customer_name: "Sara", pickup: "Jeddah Airport", dropoff: "Makkah hotel", trip_date: "2026-12-29", trip_time: "14:30", passengers: 2, vehicle: "sedan" });
check("EN plain", "Hello I need a taxi from Dammam to Bahrain on 2 January 2027 at 6 pm for 4 people with 5 bags", { pickup: "Dammam", dropoff: "Bahrain", trip_date: "2027-01-02", trip_time: "18:00", passengers: 4, luggage: "5 bags" });

const own = ["office@gmail.com"];
const mail = (from: string, subject: string, text: string, headers: Record<string, unknown> = {}) => mailVerdict({ from, subject, text, headers }, own);
assert.equal(mail("ahmed@hotmail.com", "Quote please", "Need a transfer from Riyadh to Doha"), "enquiry");
assert.equal(mail("x@gmail.com", "طلب سيارة", "أحتاج توصيل من المطار"), "enquiry");
assert.equal(mail("john@agency.com", "Rank your taxi website", "We offer SEO and backlinks for your taxi booking site"), "skip");
assert.equal(mail("news@shop.com", "Airport taxi deals", "…", { "list-unsubscribe": "<x>" }), "skip");
assert.equal(mail("office@gmail.com", "booking", "taxi"), "skip");
assert.equal(mail("info@taxisaudiarabia.com", "[TSA copy] Quotation", "taxi"), "skip");
assert.equal(stripQuoted("Yes please confirm\n\nOn Thu, 24 Dec 2026 at 10:00, TSA wrote:\n> price"), "Yes please confirm");

assert.equal(waDigits("0551234567"), "966551234567");
assert.match(waBusinessUrl("android", "+966 55 123 4567", "hi & bye"), /^intent:\/\/send\?phone=966551234567&text=hi%20%26%20bye#Intent;scheme=whatsapp;package=com\.whatsapp\.w4b;/);
assert.equal(waBusinessUrl("desktop", "+97455512345"), "https://web.whatsapp.com/send?phone=97455512345");
console.log(`OK: ${n} chats, mail rules, WhatsApp links`);

// Hot / Warm / Cold and the next step
import { heatOf, nextStep } from "../lib/ops/lead-heat";
{
  const ok = (c: boolean, m: string) => { if (!c) { console.error("FAIL heat:", m); process.exit(1); } };
  const now = Date.parse("2026-12-25T09:00:00Z");
  const b = { stage: "pending", hot: null as boolean | null, days_left: 1 as number | null };
  ok(heatOf(b) === "hot" && heatOf({ hot: null, days_left: 3 }) === "hot", "0-3 days hot");
  ok(heatOf({ hot: null, days_left: 4 }) === "warm" && heatOf({ hot: null, days_left: 14 }) === "warm", "4-14 warm");
  ok(heatOf({ hot: null, days_left: 15 }) === "cold" && heatOf({ hot: null, days_left: null }) === "cold", "later or no date cold");
  ok(heatOf({ hot: true, days_left: 40 }) === "hot" && heatOf({ hot: false, days_left: 1 }) === "warm", "own mark wins");
  ok(nextStep(b, "2026-12-25", now).step === "price", "no price yet");
  ok(nextStep({ ...b, remind_on: "2026-12-26" }, "2026-12-25", now).step === "waiting" && nextStep({ ...b, remind_on: "2026-12-25" }, "2026-12-25", now).step === "price", "reminder");
  ok(nextStep({ ...b, stage: "sent", days_left: 6, sent_at: "2026-12-25 05:00:00.12+00" }, "2026-12-25", now).step === "waiting", "sent 4h ago, far trip");
  ok(nextStep({ ...b, stage: "sent", sent_at: "2026-12-25 05:00:00+00" }, "2026-12-25", now).step === "follow", "sent 4h ago, trip tomorrow");
  ok(nextStep({ ...b, stage: "sent", sent_at: null }, "2026-12-25", now).step === "follow", "sent, time unknown");
  console.log("OK: heat and next step");
}

// Price lines inside a hand-edited message, lanes, and the owner's alert email
import { buildQuoteMessage, priceLines, swapPriceLines } from "../lib/ops/upcoming-message";
import { laneOf } from "../lib/ops/lead-heat";
import { leadAlertEmail } from "../lib/email/lead-alert";
{
  const lead = { customer_name: "Ahmed", pickup: "Riyadh", dropoff: "Doha", trip_date: "2026-12-26", trip_time: "09:00", trip_type: null, passengers: 3, luggage: null, missing: [] };
  for (const lang of ["en", "ar"] as const) {
    const a = [{ label: "Sedan", price: 1500 }], b = [{ label: "SUV", price: 2100 }];
    const own = buildQuoteMessage(lead, a, "SAR", lang) + "\nMy own line";
    const next = swapPriceLines(own, priceLines(a, "SAR", lang), priceLines(b, "SAR", lang));
    assert.ok(next.includes("2,100") && !next.includes("1,500") && next.includes("My own line"), `${lang} price swap`);
    assert.ok(swapPriceLines(buildQuoteMessage(lead, [], "SAR", lang) + "\nx", priceLines([], "SAR", lang), priceLines(a, "SAR", lang)).includes("1,500"), `${lang} first price`);
  }
  const now = Date.parse("2026-12-25T09:00:00Z");
  assert.equal(laneOf({ stage: "pending", hot: null, days_left: 1 }, "2026-12-25", now), "hot");
  assert.equal(laneOf({ stage: "confirmed", hot: null, days_left: 1 }, "2026-12-25", now), "booked");
  assert.equal(laneOf({ stage: "sent", hot: null, days_left: 1, sent_at: null }, "2026-12-25", now), "follow");
  const id = "11111111-1111-4111-8111-111111111111";
  const m = leadAlertEmail({ leadId: id, kind: "Quote form", name: "A <b>", phone: "+966 55 123 4567", pickup: "Riyadh", dropoff: "Doha", tripDate: "2026-12-26", tripTime: "09:00:00" }, "2026-12-25");
  assert.ok(m.subject.startsWith("[TSA] Lead · HOT TOMORROW · "), m.subject);
  assert.ok(m.html.includes(`https://taxisaudiarabia.com/admin/send/${id}`) && m.html.includes(`https://taxisaudiarabia.com/admin/leads/${id}`) && m.html.includes("A &lt;b&gt;") && m.html.includes("at 09:00<"), "alert buttons");
  const f = leadAlertEmail({ leadId: null, kind: "Website form", phone: "+966551234567", tripDate: "2027-02-01" }, "2026-12-25");
  assert.ok(!f.subject.includes("HOT") && f.html.includes("https://wa.me/966551234567"), "fallback");
  console.log("OK: price swap, lanes, alert email");
}
