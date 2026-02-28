
CREATE TABLE public.goal_areas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT '🎯',
  color TEXT NOT NULL DEFAULT 'emerald',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.goal_areas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own goal_areas" ON public.goal_areas
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

ALTER TABLE public.goal_plan_items ADD COLUMN IF NOT EXISTS area_id UUID REFERENCES public.goal_areas(id) ON DELETE SET NULL;
