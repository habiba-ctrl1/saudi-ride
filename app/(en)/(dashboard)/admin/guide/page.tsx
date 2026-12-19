import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "How to use | Admin Dashboard" };

// Plain Roman Urdu guide for the daily flow. Keep it short: one card per job, the button names exactly as on screen.
const STEPS: { title: string; where: string; href: string; lines: string[] }[] = [
  {
    title: "1. Nayi enquiry: chat paste karo",
    where: "Ride Desk → New enquiry", href: "/admin/desk",
    lines: [
      "Client ki WhatsApp chat copy karo aur box mein paste karo, phir \"Read details\" dabao.",
      "Naam, phone, pickup, drop, date aur gaari khud bhar jate hain. Jo khali ho ya ghalat ho, wahin theek kar do.",
      "Price aur driver cost Pricing Book se khud aa jate hain. \"Check Pricing Book\" dobara daba sakti ho. Neeche expected profit dikhta hai.",
      "Template (payment, included, not included, terms) pichli quotation wala hi khud lag jata hai. Badalna ho to \"Quotation template\" khol kar badlo.",
      "\"Create quotation\" dabao. PDF ka preview aa jayega.",
    ],
  },
  {
    title: "2. Quotation email karo",
    where: "Preview ya Waiting list", href: "/admin/desk",
    lines: [
      "Agar client ka email hai to button par likha hota hai \"Send on email to …\". Dabao aur email chali jati hai, ek copy office inbox mein bhi aati hai.",
      "Agar email nahi hai to peela box aata hai. Wahin email likho, \"Save email\" dabao, phir send karo.",
      "Waiting list mein \"Not sent yet\" wali quotation par \"Email quotation\" ka button hota hai.",
      "Email fail ho jaye to booking ke andar laal mein wajah likhi hoti hai. \"Email check\" page par test bhi kar sakti ho.",
    ],
  },
  {
    title: "3. Client ne confirm kar diya",
    where: "Ride Desk → Waiting for customer", href: "/admin/desk",
    lines: [
      "Card par \"Booking confirmed\" dabao. Ride \"Upcoming rides\" mein chali jati hai.",
      "Driver assign karna ho to booking kholo aur driver chuno.",
    ],
  },
  {
    title: "4. Ride ho gayi: complete karo",
    where: "Ride Desk → Ride day", href: "/admin/desk",
    lines: [
      "\"Ride completed\" dabao. Amount, driver aur driver ko kitne diye woh likho, phir \"Confirm completed\".",
      "Save karte hi profit khud calculate ho kar dikhta hai.",
    ],
  },
  {
    title: "5. Purani rides ka hisaab",
    where: "Ride Desk → Finish past rides", href: "/admin/desk",
    lines: [
      "Yahan woh rides hain jo ho chuki hain magar driver ya driver cost nahi likha.",
      "Har line par driver chuno, driver cost likho, \"Save\" dabao. Profit wahin dikh jata hai aur line list se hat jati hai.",
    ],
  },
  {
    title: "6. Purane client ke liye nayi quote",
    where: "Booking kholo → \"+ New quote for this client\"", href: "/admin/quotations",
    lines: [
      "Client ka naam, phone, email, route aur poora template pehle se bhar jata hai. Sirf date aur price badlo.",
      "\"Save & Email to client\" se save bhi hoti hai aur email bhi chali jati hai.",
    ],
  },
  {
    title: "7. Reminders (ghanti wala button)",
    where: "Har page par neeche daayen kone mein", href: "/admin/desk",
    lines: [
      "Laal ghanti par number dikhta hai ke kitni cheezein aap ka intezar kar rahi hain.",
      "Din mein pehli baar CRM kholne par popup khud khulta hai: kaunsi rides ho chuki hain magar complete nahi ki, kin rides ka driver nahi, aur kin quotations ka jawab nahi aaya.",
      "\"Remind me in 1 hour\" dabane se ek ghante ke liye chup ho jata hai. Har subah yehi list aap ke email par bhi aati hai.",
    ],
  },
  {
    title: "8. Dashboard (live)",
    where: "Daily work → Dashboard", href: "/admin",
    lines: [
      "Upar hari patti mein aaj ki rides, jawab ke intezar wali quotes, urgent kaam aur is mahine ki aamdani hai. Har minute khud update hota hai.",
      "\"Money, last 6 months\" chart mein har mahine ki aamdani aur profit, aur doosre chart mein kitni quotes booking bani.",
    ],
  },
];

export default function GuidePage() {
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">CRM kaise use karein</h1>
        <p className="text-sm text-slate-500">Rozana ka kaam sirf Ride Desk se hota hai. Baaki pages sirf dekhne ya hisaab ke liye hain.</p>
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
