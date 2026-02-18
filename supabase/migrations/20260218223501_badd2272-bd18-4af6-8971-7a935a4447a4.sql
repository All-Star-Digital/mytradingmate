
CREATE TABLE public.goal_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  monthly_income text NOT NULL DEFAULT '',
  yearly_income text NOT NULL DEFAULT '',
  target_date date,
  is_locked boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.goal_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own goal_settings" ON public.goal_settings FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own goal_settings" ON public.goal_settings FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own goal_settings" ON public.goal_settings FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own goal_settings" ON public.goal_settings FOR DELETE USING (auth.uid() = user_id);

CREATE UNIQUE INDEX goal_settings_user_id_idx ON public.goal_settings (user_id);
