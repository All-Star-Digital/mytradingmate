
-- Create goal_reminders table for scheduled notifications
CREATE TABLE public.goal_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  reminder_type text NOT NULL, -- 'monthly_14d', 'monthly_7d', 'weekly', 'daily', 'daily_tomorrow'
  remind_at timestamptz NOT NULL,
  message text NOT NULL,
  is_sent boolean NOT NULL DEFAULT false,
  is_recurring boolean NOT NULL DEFAULT false,
  recurrence_interval_days int,
  source_id text, -- to group related reminders
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.goal_reminders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert own reminders" ON public.goal_reminders FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can read own reminders" ON public.goal_reminders FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update own reminders" ON public.goal_reminders FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own reminders" ON public.goal_reminders FOR DELETE USING (auth.uid() = user_id);

-- Enable pg_net for cron HTTP calls
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
