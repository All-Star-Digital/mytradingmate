
CREATE TABLE public.goal_plan_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  plan_years INTEGER NOT NULL DEFAULT 5,
  year_number INTEGER NOT NULL DEFAULT 1,
  period_type TEXT NOT NULL DEFAULT 'yearly',
  quarter_number INTEGER,
  month_number INTEGER,
  title TEXT NOT NULL DEFAULT '',
  completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMP WITH TIME ZONE,
  locked BOOLEAN NOT NULL DEFAULT false,
  target_date DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.goal_plan_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own goal_plan_items" ON public.goal_plan_items
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
