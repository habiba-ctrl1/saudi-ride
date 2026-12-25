import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "How to use | Admin Dashboard" };

// Plain Roman Urdu guide for the daily flow. Keep it short: one card per job, the button names exactly as on screen.
const STEPS: { title: string; where: string; href: string; lines: string[] }[] = [
  {
    title: "1. Din ki shuruaat: Today", where: "Menu → Today", href: "/admin",
    lines: [
      "Upar 4 number hain, neeche \"Do these now\" aur \"Next rides\". Money aur Full schedule dabane se khulte hain.",
      "\"Do these now\" list mein har kaam ek line mein hota hai, aur us ke saath wohi button jo us kaam ko khatam karta hai. Upar se neeche chalti jao.",
      "Laal kinare wale kaam urgent hain. Kaam ho jaye to line khud hat jati hai.",
      "\"Gmail connected\" button dabane se nayi customer emails usi waqt check hoti hain. Warna CRM khula ho to har 5 minute mein khud check hoti hain.",
    ],
  },
  {
    title: "2. Price bhejna", where: "Leads", href: "/admin/upcoming",
    lines: [
      "Hot: 3 din ke andar safar aur price nahi gaya. Follow up: price ja chuka, ab poochna hai. Warm: 4 se 14 din. Cold: us ke baad ya date nahi. Har lead sirf ek jagah hoti hai.",
      "7 din ki line mein kisi din par dabao: us din ke sab log dikhte hain. Laal \"No price yet\" matlab price nahi gaya, hara \"Price given\" matlab chala gaya.",
      "\"Send price\" dabao, car chuno, price likho. Baaki message tayyar hota hai. Phir \"Send on WhatsApp Business\" aur chat mein send.",
      "Ghalti se dab gaya? \"I did not send it\" dabao, lead wapas aa jati hai.",
      "Price chat mein pehle de chuki ho to \"Price already given\". Baad mein karna ho to \"Remind tomorrow\".",
      "Nayi lead ki email mein \"Send price on WhatsApp\" button seedha usi customer ki screen kholta hai.",
    ],
  },
  {
    title: "3. Jin ki date guzar gayi", where: "Old rides and leads → Leads", href: "/admin/old-rides/leads",
    lines: [
      "Purani leads yahan alag rehti hain, taake Leads page saaf rahe. Yahan kuch bhi urgent nahi.",
      "\"Never got a price\": \"Go one by one\" dabao, maafi ka message WhatsApp Business mein khulta hai. Ya select kar ke band kar do.",
      "\"Got a price, no answer\": ek dafa poocho, phir band karo.",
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
    title: "7. Purani rides aur bachat", where: "Old rides and leads → Rides", href: "/admin/old-rides",
    lines: [
      "2 hafte se purani ride par CRM receipt ya review nahi mangta. Details marketing aur agli booking ke liye save rehti hain.",
      "\"Did these happen?\": ride hui thi to \"Ride happened\" dabao, customer ne kitna diya aur driver ko kitna gaya likho, \"Mark completed\". Bachat wahin dikhti hai. Customer ko kuch nahi jata.",
      "Ride nahi hui to \"Did not happen\" dabao.",
      "\"Completed rides\": har mahine ki rides, kitna aaya aur kitni bachat. \"Driver cost missing\" dabao to sirf adhoora hisaab dikhta hai.",
    ],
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
