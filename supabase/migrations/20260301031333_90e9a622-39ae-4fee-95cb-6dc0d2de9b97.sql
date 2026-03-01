
-- Goal completion history table for tracking streaks across days
CREATE TABLE public.goal_completion_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  goal_id uuid NOT NULL,
  completed_date date NOT NULL DEFAULT CURRENT_DATE,
  area_id uuid REFERENCES public.goal_areas(id) ON DELETE SET NULL,
  period_type text NOT NULL DEFAULT 'daily',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(goal_id, completed_date)
);

ALTER TABLE public.goal_completion_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own completion history"
ON public.goal_completion_history FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Index for fast streak lookups
CREATE INDEX idx_completion_history_goal_date ON public.goal_completion_history(goal_id, completed_date DESC);
CREATE INDEX idx_completion_history_user_date ON public.goal_completion_history(user_id, completed_date DESC);
