
-- Table to track tier change events (upgrades, downgrades, cancellations, reactivations)
CREATE TABLE public.tier_change_events (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  user_email text NOT NULL DEFAULT '',
  previous_tier text NOT NULL DEFAULT 'free',
  new_tier text NOT NULL DEFAULT 'free',
  previous_billing_cycle text NOT NULL DEFAULT 'monthly',
  new_billing_cycle text NOT NULL DEFAULT 'monthly',
  change_type text NOT NULL DEFAULT 'upgrade', -- upgrade, downgrade, cancellation, reactivation
  previous_monthly_revenue numeric NOT NULL DEFAULT 0,
  new_monthly_revenue numeric NOT NULL DEFAULT 0,
  revenue_delta numeric NOT NULL DEFAULT 0,
  prorated_credit numeric NOT NULL DEFAULT 0,
  prorated_charge numeric NOT NULL DEFAULT 0,
  days_remaining_in_cycle integer NOT NULL DEFAULT 0,
  effective_date timestamp with time zone NOT NULL DEFAULT now(),
  notes text NOT NULL DEFAULT '',
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.tier_change_events ENABLE ROW LEVEL SECURITY;

-- Only admins can read/manage tier change events
CREATE POLICY "Admins can manage tier_change_events" ON public.tier_change_events
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Index for fast lookups
CREATE INDEX idx_tier_change_events_user ON public.tier_change_events (user_id);
CREATE INDEX idx_tier_change_events_date ON public.tier_change_events (effective_date);
CREATE INDEX idx_tier_change_events_type ON public.tier_change_events (change_type);
