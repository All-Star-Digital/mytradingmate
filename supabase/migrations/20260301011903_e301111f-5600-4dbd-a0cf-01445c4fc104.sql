
-- Create referrers table for the sales pipeline
CREATE TABLE public.referrers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  company TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  location_country TEXT NOT NULL DEFAULT '',
  location_state TEXT NOT NULL DEFAULT '',
  how_found_me TEXT NOT NULL DEFAULT '',
  pipeline_stage TEXT NOT NULL DEFAULT 'lead',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.referrers ENABLE ROW LEVEL SECURITY;

-- Admin-only access
CREATE POLICY "Admins can manage referrers"
  ON public.referrers FOR ALL
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

-- Add referrer_id FK to referral_codes
ALTER TABLE public.referral_codes 
  ADD COLUMN IF NOT EXISTS referrer_id UUID REFERENCES public.referrers(id) ON DELETE SET NULL;

-- Create index for pipeline queries
CREATE INDEX idx_referrers_pipeline_stage ON public.referrers(pipeline_stage);
CREATE INDEX idx_referral_codes_referrer_id ON public.referral_codes(referrer_id);
