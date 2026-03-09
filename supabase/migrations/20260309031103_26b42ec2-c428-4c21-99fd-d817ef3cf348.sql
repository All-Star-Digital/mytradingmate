
-- Email send rules per campaign
CREATE TABLE public.email_send_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL,
  send_time TEXT NOT NULL DEFAULT '09:00',
  cooldown_hours INTEGER NOT NULL DEFAULT 24,
  timezone_mode TEXT NOT NULL DEFAULT 'recipient',
  fixed_timezone TEXT NOT NULL DEFAULT 'UTC',
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(campaign_id)
);

ALTER TABLE public.email_send_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage email send rules"
  ON public.email_send_rules
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Add timezone column to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'UTC';

-- Add last_email_sent_at to trial_signups for cooldown tracking
ALTER TABLE public.trial_signups ADD COLUMN IF NOT EXISTS last_email_sent_at TIMESTAMPTZ;
