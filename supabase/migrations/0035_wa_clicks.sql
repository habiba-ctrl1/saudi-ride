-- 0035: WhatsApp click attribution. ADDITIVE + idempotent. Nothing existing is touched.
-- Every click on a website WhatsApp button gets a short reference (e.g. W-7K3QX) appended to the
-- prefilled message. This table remembers which page / landing page / campaign that reference came
-- from, so when the customer's message arrives with "Ref: W-7K3QX" the owner (or, later, the
-- WhatsApp Cloud API webhook) can tie the chat — and the booking — back to the page that earned it.
-- No personal data is stored here: only page paths, campaign params and the outcome the owner sets.

CREATE TABLE IF NOT EXISTS public.wa_clicks (
  id bigserial PRIMARY KEY,
  ref text NOT NULL UNIQUE,
  path text,                 -- page the button was clicked on
  landing_path text,         -- first page of the visit (where Google / ChatGPT / an ad sent them)
  referrer_host text,        -- e.g. www.google.com, chatgpt.com (host only, never the full URL)
  cta text,                  -- button label / aria-label, trimmed
  locale text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  outcome text CHECK (outcome IS NULL OR outcome IN ('chatted','quoted','won','lost')),
  quote_ref text,            -- quotation reference once one exists
  outcome_note text,
  outcome_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS wa_clicks_created_idx ON public.wa_clicks (created_at DESC);
CREATE INDEX IF NOT EXISTS wa_clicks_landing_idx ON public.wa_clicks (landing_path);
ALTER TABLE public.wa_clicks ENABLE ROW LEVEL SECURITY;
