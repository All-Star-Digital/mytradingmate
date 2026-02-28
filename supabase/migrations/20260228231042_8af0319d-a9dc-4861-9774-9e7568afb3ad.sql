ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS subscription_tier text NOT NULL DEFAULT 'free';

-- Migrate existing premium users to platinum
UPDATE public.profiles SET subscription_tier = 'platinum' WHERE is_premium = true;

-- Add billing columns
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS billing_cycle text NOT NULL DEFAULT 'monthly',
ADD COLUMN IF NOT EXISTS subscription_started_at timestamptz,
ADD COLUMN IF NOT EXISTS subscription_expires_at timestamptz;