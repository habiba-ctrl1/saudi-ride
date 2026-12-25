// Hot / Warm / Cold and "what do I do next" for one lead. Pure rules, client-safe, tested in scripts/test-parse-enquiry.ts.
// Heat follows the travel date only, so the owner can predict it: the sooner the ride, the hotter the lead.
export const HOT_DAYS = 3;
export const WARM_DAYS = 14;
export type Heat = "hot" | "warm" | "cold";
export type Step = "price" | "follow" | "waiting" | "confirmed";

export type HeatLead = {
  stage: string; hot: boolean | null; days_left: number | null; sent_at?: string | null; nudged_at?: string | null; contacted_at?: string | null;
  remind_on?: string | null; contact_count?: number;
};

export function heatOf(l: Pick<HeatLead, "hot" | "days_left">): Heat {
  if (l.hot === true) return "hot"; // her own mark wins
  const byDate: Heat = l.days_left == null || l.days_left > WARM_DAYS ? "cold" : l.days_left <= HOT_DAYS ? "hot" : "warm";
  return l.hot === false && byDate === "hot" ? "warm" : byDate;
}

/** Hot and still without a price: the leads that cannot wait. */
export const isHotLead = (l: Pick<HeatLead, "stage" | "hot" | "days_left">) => l.stage === "pending" && heatOf(l) === "hot";

const time = (s: string | null | undefined) => (s ? new Date(s.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00")).getTime() : NaN);

export function nextStep(l: HeatLead, today: string, now = Date.now()): { step: Step; text: string } {
  if (l.stage === "confirmed") return { step: "confirmed", text: "Booked" };
  if (l.remind_on && l.remind_on > today) return { step: "waiting", text: `Reminder set for ${new Date(`${l.remind_on}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` };
  const close = l.days_left != null && l.days_left <= 1;
  if (l.stage === "pending") return { step: "price", text: close ? "Send the price now" : heatOf(l) === "hot" ? "Send the price today" : "Send the price" };
  const last = Math.max(...[l.sent_at, l.nudged_at, l.contacted_at].map(time).filter((n) => !Number.isNaN(n)), 0);
  const quietHours = last ? (now - last) / 3_600_000 : Infinity;
  if (quietHours < (close ? 3 : 24)) return { step: "waiting", text: close ? "Price sent. Check again in a few hours" : "Price sent. Check again tomorrow" };
  if ((l.contact_count ?? 0) >= 3) return { step: "follow", text: "Last try, then close it" };
  return { step: "follow", text: close ? "Ride is close: ask yes or no now" : "Ask if they want to confirm" };
}

/** The single place on the Leads page where this lead is shown. */
export type Lane = Heat | "follow" | "waiting" | "booked";
export function laneOf(l: HeatLead, today: string, now = Date.now()): Lane {
  const s = nextStep(l, today, now).step;
  return s === "confirmed" ? "booked" : s === "price" ? heatOf(l) : s;
}
