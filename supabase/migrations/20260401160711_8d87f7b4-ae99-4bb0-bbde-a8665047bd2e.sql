
-- Business expenses table (mirrors budget_future_expenses)
CREATE TABLE public.budget_business_expenses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  amount NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  icon TEXT NOT NULL DEFAULT '💼',
  category TEXT NOT NULL DEFAULT 'Other',
  expense_date TEXT NOT NULL DEFAULT '',
  account_id UUID REFERENCES public.budget_bank_accounts(id) ON DELETE SET NULL,
  reminder_days JSONB NOT NULL DEFAULT '[60,30,14,7,3]',
  locked BOOLEAN NOT NULL DEFAULT false,
  priority TEXT NOT NULL DEFAULT 'medium',
  status TEXT NOT NULL DEFAULT 'planned',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.budget_business_expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own business expenses"
  ON public.budget_business_expenses FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own business expenses"
  ON public.budget_business_expenses FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own business expenses"
  ON public.budget_business_expenses FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own business expenses"
  ON public.budget_business_expenses FOR DELETE USING (auth.uid() = user_id);

-- Business expense categories
CREATE TABLE public.budget_business_expense_categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT '📁',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.budget_business_expense_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own biz expense categories"
  ON public.budget_business_expense_categories FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own biz expense categories"
  ON public.budget_business_expense_categories FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own biz expense categories"
  ON public.budget_business_expense_categories FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own biz expense categories"
  ON public.budget_business_expense_categories FOR DELETE USING (auth.uid() = user_id);
