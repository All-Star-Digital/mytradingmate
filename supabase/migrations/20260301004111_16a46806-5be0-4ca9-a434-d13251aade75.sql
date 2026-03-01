
-- Referral codes table
CREATE TABLE public.referral_codes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  created_by UUID NOT NULL,
  referrer_name TEXT NOT NULL DEFAULT '',
  referrer_email TEXT NOT NULL DEFAULT '',
  reward_type TEXT NOT NULL DEFAULT 'revenue_share', -- 'revenue_share' or 'discount'
  reward_value NUMERIC NOT NULL DEFAULT 10, -- percentage (e.g. 10 = 10% rev share or 10% discount)
  discount_duration_months INTEGER NOT NULL DEFAULT 12, -- how many months the discount lasts
  is_active BOOLEAN NOT NULL DEFAULT true,
  max_uses INTEGER, -- null = unlimited
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE
);

-- Referral tracking table
CREATE TABLE public.referral_signups (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  referral_code_id UUID NOT NULL REFERENCES public.referral_codes(id) ON DELETE CASCADE,
  referred_user_id UUID NOT NULL,
  referred_email TEXT NOT NULL DEFAULT '',
  signed_up_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  subscription_tier TEXT NOT NULL DEFAULT 'free',
  total_revenue_generated NUMERIC NOT NULL DEFAULT 0,
  referrer_earnings NUMERIC NOT NULL DEFAULT 0,
  discount_applied BOOLEAN NOT NULL DEFAULT false
);

-- Enable RLS
ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_signups ENABLE ROW LEVEL SECURITY;

-- Admin-only policies using has_role function
CREATE POLICY "Admins can manage referral_codes"
  ON public.referral_codes
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can manage referral_signups"
  ON public.referral_signups
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Allow any authenticated user to read active referral codes (for signup flow)
CREATE POLICY "Users can read active referral codes"
  ON public.referral_codes
  FOR SELECT
  TO authenticated
  USING (is_active = true);
