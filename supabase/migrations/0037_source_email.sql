-- 0037: quotations.source can now be 'email' (enquiries that arrived only by email), so the Ride Desk
-- keeps WhatsApp, email and website enquiries apart. ADDITIVE: an enum value is only added.
ALTER TYPE public.lead_source ADD VALUE IF NOT EXISTS 'email';
