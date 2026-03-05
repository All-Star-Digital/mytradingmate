
CREATE TABLE public.health_supplements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL DEFAULT '',
  brand text NOT NULL DEFAULT '',
  dose text NOT NULL DEFAULT '',
  quantity text NOT NULL DEFAULT '',
  frequency text NOT NULL DEFAULT 'daily',
  time_of_day text NOT NULL DEFAULT 'morning',
  notes text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.health_supplements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own supplements"
  ON public.health_supplements FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
