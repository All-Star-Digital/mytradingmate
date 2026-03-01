ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email_reminders boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS email_weekly_summary boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS email_support_replies boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS email_welcome boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS email_drip_campaign boolean NOT NULL DEFAULT true;