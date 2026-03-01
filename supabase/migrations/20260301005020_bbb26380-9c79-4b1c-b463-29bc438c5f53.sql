
-- Add new columns to referral_codes
ALTER TABLE public.referral_codes
  ADD COLUMN IF NOT EXISTS company text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS phone text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS location_country text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS location_state text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS how_found_me text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS notes text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS website text NOT NULL DEFAULT '';

-- Create a table for customizable discovery sources
CREATE TABLE public.referral_discovery_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(label, created_by)
);

ALTER TABLE public.referral_discovery_sources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage discovery sources"
  ON public.referral_discovery_sources FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

-- Seed default discovery sources
-- We'll insert them with a placeholder created_by; admin will own them
-- Actually, let's make them readable by all admins by using a simpler approach
CREATE POLICY "Authenticated users can read discovery sources"
  ON public.referral_discovery_sources FOR SELECT
  TO authenticated
  USING (true);

-- Add referral_code_used to profiles to track which code a user signed up with
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS referral_code_used text NOT NULL DEFAULT '';

-- Create a notes table for referral codes with timestamps
CREATE TABLE public.referral_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_code_id uuid NOT NULL REFERENCES public.referral_codes(id) ON DELETE CASCADE,
  note text NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.referral_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage referral notes"
  ON public.referral_notes FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));
