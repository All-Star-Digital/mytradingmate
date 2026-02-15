-- Add display_name and default_risk_percent to profiles
ALTER TABLE public.profiles
ADD COLUMN display_name text NOT NULL DEFAULT '',
ADD COLUMN default_risk_percent numeric NOT NULL DEFAULT 2,
ADD COLUMN preferred_assets text[] NOT NULL DEFAULT '{}',
ADD COLUMN notifications_enabled boolean NOT NULL DEFAULT true;

-- Allow users to update their own profile
CREATE POLICY "Users can update own profile"
ON public.profiles
FOR UPDATE
USING (auth.uid() = user_id);