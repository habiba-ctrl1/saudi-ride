-- 0036: WhatsApp Cloud API (coexistence) message store. ADDITIVE + idempotent.
-- wa_webhook_events: every raw webhook body as received (debugging + replay if parsing changes).
-- wa_messages: one row per message, both directions: customer -> us ('in') and our replies from
-- the Business app / API ('out', Meta field smb_message_echoes). History sync rows are 'history'.
-- Personal data (customer phone + text) lives here; service-role access only (RLS on, no policies).

CREATE TABLE IF NOT EXISTS public.wa_webhook_events (
  id bigserial PRIMARY KEY,
  field text,
  payload jsonb NOT NULL,
  error text,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS wa_webhook_events_received_idx ON public.wa_webhook_events (received_at DESC);
ALTER TABLE public.wa_webhook_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.wa_messages (
  id bigserial PRIMARY KEY,
  wa_message_id text NOT NULL UNIQUE,
  customer_phone text NOT NULL,          -- digits only, international format (e.g. 9665XXXXXXXX)
  customer_name text,                    -- WhatsApp profile name, when Meta sends it
  direction text NOT NULL CHECK (direction IN ('in','out')),
  source text NOT NULL DEFAULT 'live' CHECK (source IN ('live','echo','history')),
  msg_type text,
  body text,
  ref text,                              -- W-XXXXX found in the text, if any
  sent_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS wa_messages_phone_idx ON public.wa_messages (customer_phone, sent_at DESC);
CREATE INDEX IF NOT EXISTS wa_messages_sent_idx ON public.wa_messages (sent_at DESC);
CREATE INDEX IF NOT EXISTS wa_messages_ref_idx ON public.wa_messages (ref) WHERE ref IS NOT NULL;
ALTER TABLE public.wa_messages ENABLE ROW LEVEL SECURITY;

-- Link a click ref to the customer who sent it (set by the webhook on the first matching message).
ALTER TABLE public.wa_clicks ADD COLUMN IF NOT EXISTS customer_phone text;
