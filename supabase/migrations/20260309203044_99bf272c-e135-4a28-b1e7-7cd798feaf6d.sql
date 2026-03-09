
CREATE TABLE public.budget_future_expenses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  amount NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  icon TEXT NOT NULL DEFAULT '📅',
  category TEXT NOT NULL DEFAULT 'Other',
  expense_date TEXT NOT NULL DEFAULT '',
  account_id TEXT DEFAULT NULL,
  reminder_days JSONB NOT NULL DEFAULT '[60,30,14,7,3]'::jsonb,
  locked BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.budget_future_expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own future expenses"
  ON public.budget_future_expenses FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own future expenses"
  ON public.budget_future_expenses FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own future expenses"
  ON public.budget_future_expenses FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own future expenses"
  ON public.budget_future_expenses FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
