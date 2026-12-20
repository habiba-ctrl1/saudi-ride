-- 0039: Marketing list opt-outs. ADDITIVE + idempotent. Nothing existing is touched.
-- The marketing list (/admin/marketing) is computed live from lead_inbox + quotations — nothing is copied
-- or deleted. This table only removes people who asked not to be contacted from the list's exports.
-- contact_key = last 9 phone digits, or the lower-cased email when there is no phone.
CREATE TABLE IF NOT EXISTS public.marketing_optout (
  contact_key text PRIMARY KEY,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.marketing_optout ENABLE ROW LEVEL SECURITY;
