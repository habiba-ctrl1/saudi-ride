-- 0033: Stage 1 (platform audit 2026-11-22). ADDITIVE + idempotent. No row is deleted or rewritten.
--  1. lead_inbox: two new source values (superset CHECK — every existing row stays valid),
--     possible_duplicate_of + last_urgent_alert_at columns.
--  2. assignments: append-only driver/vehicle assignment history per quotation (overlap checks read it).
--     Backfilled once from the driver/vehicle currently stored on quotations (no quotation row changes).
--  3. supplier_users: per-supplier logins for FUTURE suppliers (cost-only portal). Created empty.
--     Asim's existing /vendor portal (env login, vendor_* tables) is untouched.

-- 1. lead_inbox ------------------------------------------------------------------------------
ALTER TABLE public.lead_inbox DROP CONSTRAINT IF EXISTS lead_inbox_source_check;
ALTER TABLE public.lead_inbox ADD CONSTRAINT lead_inbox_source_check
  CHECK (source IN ('website_form','website_quote','contact_form','email','manual','whatsapp_paste',
                    'website_request','website_booking'));
ALTER TABLE public.lead_inbox ADD COLUMN IF NOT EXISTS possible_duplicate_of uuid REFERENCES public.lead_inbox(id) ON DELETE SET NULL;
ALTER TABLE public.lead_inbox ADD COLUMN IF NOT EXISTS last_urgent_alert_at timestamptz;
CREATE INDEX IF NOT EXISTS lead_inbox_email_idx ON public.lead_inbox (lower(customer_email));

-- 2. assignments -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id uuid NOT NULL REFERENCES public.quotations(id) ON DELETE CASCADE,
  partner_id uuid REFERENCES public.partners(id) ON DELETE SET NULL,
  driver_name text,
  driver_phone text,            -- as entered
  driver_phone_norm text,       -- digits only, last 9 (matching key)
  vehicle_plate text,
  vehicle_plate_norm text,      -- upper, no spaces/dashes (matching key)
  vehicle_detail text,
  supplier_cost numeric(10,2) CHECK (supplier_cost IS NULL OR supplier_cost >= 0),
  starts_at timestamptz,        -- ride window used for overlap checks (NULL = unknown date)
  ends_at timestamptz,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','replaced','unassigned')),
  conflict_note text,           -- conflicts the admin saw and confirmed when saving
  source text NOT NULL DEFAULT 'admin' CHECK (source IN ('admin','backfill')),
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  closed_by text
);
CREATE INDEX IF NOT EXISTS assignments_quotation_idx ON public.assignments (quotation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS assignments_active_partner_idx ON public.assignments (partner_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS assignments_active_phone_idx ON public.assignments (driver_phone_norm) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS assignments_active_plate_idx ON public.assignments (vehicle_plate_norm) WHERE status = 'active';
CREATE UNIQUE INDEX IF NOT EXISTS assignments_one_active_per_quote ON public.assignments (quotation_id) WHERE status = 'active';
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;

-- Backfill: one 'active' history row per quotation that already has a driver/vehicle. Window =
-- trip_date (+trip_time) in KSA time; ends at return_date end-of-day, else start+6h, else end of trip day.
INSERT INTO public.assignments (quotation_id, partner_id, driver_name, driver_phone, driver_phone_norm,
                                vehicle_plate, vehicle_plate_norm, vehicle_detail, supplier_cost,
                                starts_at, ends_at, status, source, created_by, created_at)
SELECT q.id, q.partner_id, q.driver_name, q.driver_phone,
       NULLIF(right(regexp_replace(COALESCE(q.driver_phone,''), '\D', '', 'g'), 9), ''),
       q.vehicle_plate, NULLIF(upper(regexp_replace(COALESCE(q.vehicle_plate,''), '[\s-]', '', 'g')), ''),
       q.vehicle_detail, q.driver_cost,
       w.s, w.e, 'active', 'backfill', 'migration-0033', now()
FROM public.quotations q
CROSS JOIN LATERAL (
  SELECT
    CASE WHEN q.trip_date IS NULL THEN NULL
         WHEN q.trip_time IS NOT NULL THEN ((q.trip_date + q.trip_time) AT TIME ZONE 'Asia/Riyadh')
         ELSE (q.trip_date::timestamp AT TIME ZONE 'Asia/Riyadh') END AS s,
    CASE WHEN q.trip_date IS NULL THEN NULL
         WHEN q.return_date IS NOT NULL AND q.return_date >= q.trip_date THEN ((q.return_date + 1)::timestamp AT TIME ZONE 'Asia/Riyadh')
         WHEN q.trip_time IS NOT NULL THEN ((q.trip_date + q.trip_time) AT TIME ZONE 'Asia/Riyadh') + interval '6 hours'
         ELSE ((q.trip_date + 1)::timestamp AT TIME ZONE 'Asia/Riyadh') END AS e
) w
WHERE (q.partner_id IS NOT NULL OR NULLIF(q.driver_name,'') IS NOT NULL OR NULLIF(q.vehicle_plate,'') IS NOT NULL)
  AND NOT EXISTS (SELECT 1 FROM public.assignments a WHERE a.quotation_id = q.id);

-- 3. supplier_users --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.supplier_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,   -- stored lower-case
  name text,
  password_hash text NOT NULL,  -- scrypt$N$r$p$salt$hash (lib/auth/password.ts)
  role text NOT NULL DEFAULT 'supplier_admin' CHECK (role IN ('supplier_admin','supplier_staff')),
  is_active boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.supplier_users ENABLE ROW LEVEL SECURITY;
