import { alertSubject } from "@/lib/email/subjects";
import { cta, esc, para, row, table, wrapper } from "@/lib/email/templates";

// The alert the owner gets for every new enquiry. The big button opens the CRM send screen (price box + ready message),
// because an email link cannot choose the WhatsApp Business app by itself; the CRM page can.
const CRM = "https://taxisaudiarabia.com/admin";

export type LeadAlert = {
  /** lead_inbox id. Null when the lead could not be saved in the CRM: the buttons then fall back to the list and the plain chat. */
  leadId: string | null;
  category?: "Lead" | "Booking" | "Contact";
  kind: string; // "Website form", "Quote form" …
  ref?: string | null;
  name?: string | null; phone?: string | null; email?: string | null;
  pickup?: string | null; dropoff?: string | null;
  tripDate?: string | null; tripTime?: string | null;
  vehicle?: string | null; passengers?: string | number | null; luggage?: string | null;
  extra?: [string, string | number | null | undefined][];
  message?: string | null;
};

const ksaToday = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);

export function leadAlertEmail(a: LeadAlert, today = ksaToday()): { subject: string; html: string } {
  const date = a.tripDate && /^\d{4}-\d{2}-\d{2}/.test(a.tripDate) ? a.tripDate.slice(0, 10) : null;
  const left = date ? Math.round((Date.parse(date) - Date.parse(today)) / 86400000) : null;
  const urgent = left === 0 ? "TODAY" : left === 1 ? "TOMORROW" : left != null && left > 1 && left <= 3 ? `in ${left} days` : null;
  const clock = a.tripTime || /T(\d{2}:\d{2})/.exec(a.tripDate ?? "")?.[1];
  const time = clock ? ` at ${clock.slice(0, 5)}` : "";
  const day = date ? new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : a.tripDate ?? null;
  const digits = (a.phone ?? "").replace(/\D/g, "");
  const route = a.pickup || a.dropoff ? `${a.pickup || "?"} → ${a.dropoff || "?"}` : null;
  const line = (label: string, v: unknown) => (v === null || v === undefined || v === "" ? "" : row(label, esc(v)));
  const link = (href: string, text: string) => `<a href="${href}" style="color:#0F7A37;font-weight:600;">${esc(text)}</a>`;

  const body = `
    ${urgent ? `<p style="margin:0 0 14px;background:#FEF2F2;border:1px solid #FECACA;border-radius:8px;padding:10px 14px;color:#991B1B;font-size:14px;font-weight:700;">Hot lead: travels ${urgent}. Send the price now.</p>` : ""}
    ${table(
      line("Customer", a.name || "No name") +
      (route ? row("Trip", `<strong>${esc(route)}</strong>`) : "") +
      line("Date", day ? `${day}${time}` : route ? "Not given" : null) +
      line("Car", a.vehicle) + line("Passengers", a.passengers) + line("Luggage", a.luggage) +
      (a.extra ?? []).map(([l, v]) => line(l, v)).join("") +
      (a.phone ? row("Phone", link(`tel:+${digits}`, a.phone)) : "") +
      (a.email ? row("Email", link(`mailto:${encodeURIComponent(a.email).replace(/%40/g, "@")}`, a.email)) : "") +
      line("Reference", a.ref)
    )}
    ${a.message ? `<div style="background:#F9FAFB;border-left:3px solid #16A34A;border-radius:6px;padding:12px 16px;margin-top:14px;color:#111827;font-size:13px;line-height:1.7;">${esc(a.message).replace(/\n/g, "<br/>")}</div>` : ""}
    ${a.leadId
      ? `<div style="margin:18px 0 14px;">` + cta(a.phone ? "Send price on WhatsApp" : "Send price", `${CRM}/send/${a.leadId}`) + "&nbsp; " + cta("Open in CRM", `${CRM}/leads/${a.leadId}`, "yellow") + "</div>"
      : `<div style="margin:18px 0 14px;">` + (digits.length >= 8 ? cta("Open WhatsApp chat", `https://wa.me/${digits}`) : "") + " " + cta("Open in CRM", `${CRM}/upcoming`, "yellow") + "</div>"}
    ${para(a.leadId ? "The first button opens this customer with the message ready. Pick the car, type the price, press send." : "This one is not in the CRM yet. It appears there when you open the Leads page.")}`;
  return {
    subject: alertSubject(a.category ?? "Lead", urgent ? `HOT ${urgent}` : null, a.name || a.kind, route, a.name ? a.kind : null, a.ref),
    html: wrapper(a.category === "Contact" ? "New message" : a.category === "Booking" ? "New booking request" : "New lead", body, "Internal notification — Taxi Saudi Arabia operations."),
  };
}
