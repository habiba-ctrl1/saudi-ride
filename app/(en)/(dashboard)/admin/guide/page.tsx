import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "How to use | Admin Dashboard" };

// Plain Roman Urdu guide for the daily flow. Keep it short: one card per job, the button names exactly as on screen.
const STEPS: { title: string; where: string; href: string; lines: string[] }[] = [
  {
    title: "1. Din ki shuruaat: Today", where: "Menu → Today", href: "/admin",
    lines: [
      "\"Do these now\" list mein har kaam ek line mein hota hai, aur us ke saath wohi button jo us kaam ko khatam karta hai. Upar se neeche chalti jao.",
      "Laal kinare wale kaam urgent hain. Kaam ho jaye to line khud hat jati hai.",
      "\"Gmail connected\" button dabane se nayi customer emails usi waqt check hoti hain. Warna CRM khula ho to har 5 minute mein khud check hoti hain.",
    ],
  },
  {
    title: "2. Price bhejna", where: "Leads → Hot", href: "/admin/upcoming?tab=hot",
    lines: [
      "Hot: 3 din ke andar safar. Warm: 4 se 14 din. Cold: us ke baad, ya date hi nahi batayi. Aag wale button se khud bhi hot laga sakti ho.",
      "Upar 7 din ki line hai (aaj, kal, parson). Kisi din par dabao to sirf us din ke log dikhte hain: kis ko price chahiye, kis ko follow up, aur kaunsi ride booked hai.",
      "Har card par agla kaam likha hota hai. Price pehle de chuki ho to \"Price already given\" dabao. Baad mein karna ho to \"Remind tomorrow\".",
      "\"Send price\" dabao, price likho, phir \"Send on WhatsApp Business\". Message tayyar khulta hai, send aap dabati ho.",
      "Baat ho gayi magar price nahi diya? \"Contacted\" dabao. Agle din tak yaad nahi dilaya jayega.",
    ],
  },
  {
    title: "3. Jo leads reh gayin", where: "Leads → Date passed", href: "/admin/upcoming?tab=missed",
    lines: [
      "Jin ki date guzar gayi aur price nahi gaya, woh yahan alag hoti hain.",
      "\"Go one by one\" dabao: ek ek kar ke maafi ka message WhatsApp Business mein khulta hai (English ya Arabic).",
      "Chat mein price de chuki thi to \"Price was given\" dabao. Purani leads ek saath select kar ke band bhi kar sakti ho.",
      "Neeche woh log hain jinhein price gaya magar jawab nahi aaya: ek dafa poocho, phir band karo.",
      "Ek waqt mein thode message bhejo. Bohat saare ek saath bhejne se WhatsApp number block kar sakta hai.",
    ],
  },
  {
    title: "4. Chat se quotation PDF", where: "Ride Desk", href: "/admin/desk",
    lines: [
      "WhatsApp chat ya email paste karo (English ya Arabic) aur \"Read details\" dabao. Peela khana khali hai, woh bhar do.",
      "Lead pehle se CRM mein ho to us par \"Make quotation PDF\" dabao, details khud aa jati hain.",
      "\"Make PDF\" dabao. PDF usi waqt khul jata hai, parho, phir \"Send PDF\". Email chali jati hai aur card par \"PDF sent\" likha aata hai.",
      "WhatsApp par bhejna ho to \"Send on WhatsApp Business\", phir \"Yes, sent\".",
    ],
  },
  {
    title: "5. Client ne haan keh di", where: "Ride Desk → Waiting for customer", href: "/admin/desk",
    lines: ["\"Booking confirmed\" dabao. Ride \"Upcoming rides\" mein chali jati hai.", "Ride se 3 din pehle tak driver na ho to Today par \"Assign driver\" aata hai."],
  },
  {
    title: "6. Ride ho gayi: receipt aur review", where: "Today ya Ride Desk → Ride day", href: "/admin",
    lines: [
      "Pickup ke kuch ghante baad CRM khud poochta hai \"Ride finished?\". \"Send receipt\" dabao aur paisa likho.",
      "Receipt client ko email hoti hai aur Trustpilot ko copy jati hai, phir Trustpilot client ko review ki email bhejta hai.",
      "Usi window mein \"Review message\" aur \"Copy Trustpilot link\" bhi hain. Review sab se maango, sirf khush clients se nahi, yeh Trustpilot ka rule hai.",
    ],
  },
  {
    title: "7. Purani rides ka hisaab", where: "Ride Desk → Finish past rides", href: "/admin/desk",
    lines: ["Driver chuno, driver cost likho, \"Save\" dabao. Profit wahin dikh jata hai."],
  },
  {
    title: "8. WhatsApp Business", where: "Har page par", href: "/admin",
    lines: [
      "Phone par har WhatsApp button WhatsApp Business app kholta hai.",
      "Computer par WhatsApp Web khulta hai. Ek dafa WhatsApp Business phone se link karo: Linked devices → Link a device. Menu ke neeche \"PC app\" bhi chun sakti ho.",
      "WhatsApp ki chat CRM khud nahi parh sakta. Nayi WhatsApp enquiry Ride Desk mein paste karni hoti hai.",
    ],
  },
  {
    title: "9. Purane client ke liye nayi quote", where: "Booking kholo → \"+ New quote for this client\"", href: "/admin/quotations",
    lines: ["Naam, phone, email, route aur template pehle se bhar jata hai. Sirf date aur price badlo."],
  },
];

export default function GuidePage() {
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">CRM kaise use karein</h1>
        <p className="text-sm text-slate-500">Subah &quot;Today&quot; kholo aur upar se neeche kaam karti jao. Baaki CRM yaad dilata hai.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {STEPS.map((s) => (
          <section key={s.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">{s.title}</h2>
            <Link href={s.href} className="text-xs font-medium text-emerald-700 hover:underline">{s.where}</Link>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
              {s.lines.map((l) => <li key={l}>{l}</li>)}
            </ul>
          </section>
        ))}
      </div>
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-slate-700">
        <b className="text-slate-900">Email aa rahi hai ya nahi?</b> <Link href="/admin/email-check" className="font-medium text-emerald-700 hover:underline">Email check</Link> page par
        &quot;Send a test email to me&quot; dabao. Test sirf aap ke apne email par jata hai. Wahan pichli 25 emails bhi dikhti hain, kaunsi gayi aur kaunsi fail hui.
      </section>
    </div>
  );
}
