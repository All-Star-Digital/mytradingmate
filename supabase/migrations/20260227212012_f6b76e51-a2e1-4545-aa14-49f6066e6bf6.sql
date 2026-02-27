
CREATE TABLE public.budget_paid_debts (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  name text NOT NULL DEFAULT '',
  original_balance numeric NOT NULL DEFAULT 0,
  total_paid numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  paid_off_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.budget_paid_debts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own budget_paid_debts" ON public.budget_paid_debts
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
