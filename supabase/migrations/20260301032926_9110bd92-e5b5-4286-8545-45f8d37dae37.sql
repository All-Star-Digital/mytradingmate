
-- Trial signups table for 7-day free trial mailing list
CREATE TABLE public.trial_signups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  country_code text NOT NULL DEFAULT '',
  trial_start timestamp with time zone NOT NULL DEFAULT now(),
  trial_end timestamp with time zone NOT NULL DEFAULT (now() + interval '7 days'),
  is_converted boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.trial_signups ENABLE ROW LEVEL SECURITY;

-- Anyone authenticated can insert their own signup
CREATE POLICY "Users can insert own trial signup"
  ON public.trial_signups FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can read their own trial signup
CREATE POLICY "Users can read own trial signup"
  ON public.trial_signups FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Admins can manage all trial signups
CREATE POLICY "Admins can manage all trial signups"
  ON public.trial_signups FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));
