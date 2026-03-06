ALTER TABLE public.admin_manual_users
  ADD COLUMN trial_end_date date DEFAULT NULL,
  ADD COLUMN assigned_tier text DEFAULT NULL;