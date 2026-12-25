// Client-safe types for the "what do I do next" queue (Today page, popup, daily email).
export type QueueKind = "reply" | "price" | "ride_done" | "receipt" | "pdf" | "driver" | "followup";

export type QueueItem = {
  key: string; // kind + id, stable between refreshes
  kind: QueueKind;
  id: string; // lead id for reply/price, quotation id for the rest
  ref: string;
  name: string;
  phone: string | null;
  email: string | null;
  lang: "en" | "ar";
  pickup: string | null;
  dropoff: string | null;
  trip_date: string | null;
  trip_time: string | null;
  days_left: number | null;
  price: number | null;
  currency: string;
  paid: number | null;
  sent_at: string | null;
  sent_via: string | null;
  note: string | null;
  urgent: boolean;
  hot: boolean;
  /** follow-ups only: true when the price went out from the Leads page and no quotation exists yet */
  is_lead: boolean;
};

export type WorkQueue = { today: string; items: QueueItem[]; missed: number; hotLeads: number; syncError?: string };

export { isHotLead } from "@/lib/ops/lead-heat";
