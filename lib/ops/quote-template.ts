// Quotation "template": the extra sections a quotation PDF shows (what is included, what is not, custom terms, payment
// method, itinerary…). They are stored as a marker block inside quotations.luggage_notes (no schema change), e.g.
//
//   2 large + 1 small bag          <- plain luggage text (shown on the PDF as notes)
//   PAYMENT: Bank transfer
//   INCLUDED:
//   - Fuel and driver
//   TERMS:
//   - Free cancellation up to 24 hours before pickup.
//
// This module is the ONE place that reads and writes that block, so the PDF, the Ride Desk, the New Quotation form
// and the booking page all agree. Pure: no DB, no network.

export type QuoteTemplate = {
  vehicleLabel: string;
  purpose: string;
  serviceHours: string;
  itineraryNote: string;
  validUntil: string;
  paymentMethod: string;
  itinerary: string[];
  included: string[];
  excluded: string[];
  customTerms: string[];
};

export const EMPTY_TEMPLATE: QuoteTemplate = {
  vehicleLabel: "", purpose: "", serviceHours: "", itineraryNote: "", validUntil: "", paymentMethod: "",
  itinerary: [], included: [], excluded: [], customTerms: [],
};

const SINGLE = [
  ["VEHICLE:", "vehicleLabel"],
  ["FOR:", "purpose"],
  ["SERVICE HOURS:", "serviceHours"],
  ["ITINERARY_NOTE:", "itineraryNote"],
  ["VALID UNTIL:", "validUntil"],
  ["PAYMENT:", "paymentMethod"],
] as const;
// Order matters for matching: "NOT INCLUDED:" must be tested before "INCLUDED:".
const LIST = [
  ["ITINERARY:", "itinerary"],
  ["NOT INCLUDED:", "excluded"],
  ["INCLUDED:", "included"],
  ["TERMS:", "customTerms"],
] as const;

type SingleKey = (typeof SINGLE)[number][1];
type ListKey = (typeof LIST)[number][1];

/** The sections that describe HOW we quote (copied from the last quotation into a new one).
 *  Trip-specific sections (vehicle label, purpose, hours, itinerary, validity) are never copied. */
export const REUSABLE_KEYS = ["paymentMethod", "included", "excluded", "customTerms"] as const;

/** Standard terms the PDF prints when a quotation has no custom TERMS block. Kept here so the editor can show them. */
export const DEFAULT_QUOTE_TERMS = [
  "This price includes the driver and fuel for the trip described above.",
  "Any change in date, time, route, pickup point or vehicle may adjust the price.",
  "Free cancellation up to 24 hours before pickup.",
  "Extra stops, waiting beyond 30 minutes, or additional passengers/luggage not listed above may be charged separately.",
];

const hasMarker = (text: string) => [...SINGLE, ...LIST].some(([m]) => text.includes(m));

/** Splits luggage_notes into the plain luggage text and the template block. Mirrors what the PDF has always done. */
export function splitNotes(notes: string | null | undefined): { luggage: string; template: QuoteTemplate; hasTemplate: boolean } {
  const template: QuoteTemplate = { ...EMPTY_TEMPLATE, itinerary: [], included: [], excluded: [], customTerms: [] };
  if (!notes) return { luggage: "", template, hasTemplate: false };
  if (!hasMarker(notes)) return { luggage: notes.trim(), template, hasTemplate: false };

  let current: ListKey | null = null;
  const leftover: string[] = [];
  for (const raw of notes.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const single = SINGLE.find(([m]) => line.startsWith(m));
    if (single) { template[single[1] as SingleKey] = line.slice(single[0].length).trim(); current = null; continue; }
    const list = LIST.find(([m]) => line.startsWith(m));
    if (list) { current = list[1]; continue; }
    if (current) template[current].push(line.replace(/^[-•]\s*|^\d+[.)]\s+/, "").trim());
    else leftover.push(line);
  }
  return { luggage: leftover.join(" "), template, hasTemplate: true };
}

/** Builds luggage_notes back from plain luggage text + template. Empty sections are left out. */
export function joinNotes(luggage: string | null | undefined, t: Partial<QuoteTemplate> | null | undefined): string | null {
  const out: string[] = [];
  const plain = (luggage ?? "").replace(/\s*\n\s*/g, " ").trim();
  if (plain) out.push(plain);
  if (t) {
    for (const [m, k] of SINGLE) {
      const v = (t[k] ?? "").toString().replace(/\s*\n\s*/g, " ").trim();
      if (v) out.push(`${m} ${v}`);
    }
    for (const [m, k] of LIST) {
      const items = (t[k] ?? []).map((x) => x.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
      if (items.length) out.push(m, ...items.map((x) => `- ${x}`));
    }
  }
  return out.length ? out.join("\n") : null;
}

/** Only the reusable sections of a template (what gets copied from the last quotation). */
export function reusablePart(t: QuoteTemplate): Partial<QuoteTemplate> {
  return { paymentMethod: t.paymentMethod, included: [...t.included], excluded: [...t.excluded], customTerms: [...t.customTerms] };
}

export const isReusableEmpty = (t: Partial<QuoteTemplate> | null | undefined) =>
  !t || (!t.paymentMethod?.trim() && !t.included?.length && !t.excluded?.length && !t.customTerms?.length);

/** Textarea helpers: one item per line. */
export const linesToList = (s: string) => s.split("\n").map((x) => x.trim().replace(/^[-•]\s*|^\d+[.)]\s+/, "").trim()).filter(Boolean);
export const listToLines = (l: string[] | undefined) => (l ?? []).join("\n");
