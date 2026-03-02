
-- Funnel events table for full funnel tracking with campaign attribution
CREATE TABLE public.funnel_events (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_type text NOT NULL DEFAULT '',
  session_id text NOT NULL DEFAULT '',
  visitor_id text NOT NULL DEFAULT '',
  user_id uuid,
  trial_signup_id uuid,
  utm_source text NOT NULL DEFAULT '',
  utm_medium text NOT NULL DEFAULT '',
  utm_campaign text NOT NULL DEFAULT '',
  utm_content text NOT NULL DEFAULT '',
  utm_term text NOT NULL DEFAULT '',
  referrer text NOT NULL DEFAULT '',
  page_url text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.funnel_events ENABLE ROW LEVEL SECURITY;

-- Public insert policy (anonymous visitors can log events)
CREATE POLICY "Anyone can insert funnel events"
ON public.funnel_events
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Only admins can read funnel events
CREATE POLICY "Admins can read funnel_events"
ON public.funnel_events
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- Only admins can delete funnel events
CREATE POLICY "Admins can delete funnel_events"
ON public.funnel_events
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- Index for fast queries
CREATE INDEX idx_funnel_events_type_created ON public.funnel_events (event_type, created_at DESC);
CREATE INDEX idx_funnel_events_campaign ON public.funnel_events (utm_campaign, created_at DESC);
CREATE INDEX idx_funnel_events_session ON public.funnel_events (session_id);
CREATE INDEX idx_funnel_events_visitor ON public.funnel_events (visitor_id);
