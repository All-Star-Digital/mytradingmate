
ALTER TABLE public.health_supplements 
  ADD COLUMN IF NOT EXISTS cost_currency text NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS dose_unit text NOT NULL DEFAULT 'mg',
  ADD COLUMN IF NOT EXISTS alarm_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS alarm_time text NOT NULL DEFAULT '08:00',
  ADD COLUMN IF NOT EXISTS alarm_days jsonb NOT NULL DEFAULT '["mon","tue","wed","thu","fri","sat","sun"]'::jsonb,
  ADD COLUMN IF NOT EXISTS dose_tracking_enabled boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.supplement_dose_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplement_id uuid NOT NULL REFERENCES public.health_supplements(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  taken_at timestamp with time zone NOT NULL DEFAULT now(),
  dose_number integer NOT NULL DEFAULT 1,
  date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.supplement_dose_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own dose logs"
  ON public.supplement_dose_logs
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
