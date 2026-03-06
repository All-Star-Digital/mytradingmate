-- Fix: trial_signups user_id should not be nullable when RLS depends on it
DROP POLICY IF EXISTS "Users can read own trial signup" ON public.trial_signups;

ALTER TABLE public.trial_signups ALTER COLUMN user_id SET NOT NULL;

CREATE POLICY "Users can read own trial signup"
  ON public.trial_signups
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);