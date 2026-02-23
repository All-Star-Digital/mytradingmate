
-- Budget Transactions
CREATE TABLE public.budget_transactions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  type TEXT NOT NULL DEFAULT 'expense',
  amount NUMERIC NOT NULL DEFAULT 0,
  category TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  budget_account_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.budget_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own budget_transactions" ON public.budget_transactions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Budget Categories
CREATE TABLE public.budget_categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  budgeted NUMERIC NOT NULL DEFAULT 0,
  icon TEXT NOT NULL DEFAULT '📁',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.budget_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own budget_categories" ON public.budget_categories FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Budget Debts
CREATE TABLE public.budget_debts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  balance NUMERIC NOT NULL DEFAULT 0,
  minimum_payment NUMERIC NOT NULL DEFAULT 0,
  interest_rate NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.budget_debts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own budget_debts" ON public.budget_debts FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Budget Goals
CREATE TABLE public.budget_goals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT '🎯',
  target_amount NUMERIC NOT NULL DEFAULT 0,
  saved_amount NUMERIC NOT NULL DEFAULT 0,
  deadline DATE,
  color TEXT NOT NULL DEFAULT 'hsl(200, 70%, 50%)',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.budget_goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own budget_goals" ON public.budget_goals FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Budget Bank Accounts
CREATE TABLE public.budget_bank_accounts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL DEFAULT 'checking',
  balance NUMERIC NOT NULL DEFAULT 0,
  icon TEXT NOT NULL DEFAULT '🏦',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.budget_bank_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own budget_bank_accounts" ON public.budget_bank_accounts FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Budget Subscriptions
CREATE TABLE public.budget_subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  amount NUMERIC NOT NULL DEFAULT 0,
  billing_cycle TEXT NOT NULL DEFAULT 'monthly',
  category TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT '📺',
  next_billing_date DATE NOT NULL DEFAULT CURRENT_DATE,
  budget_account_id TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  currency TEXT NOT NULL DEFAULT 'USD',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.budget_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own budget_subscriptions" ON public.budget_subscriptions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Budget Recurring Incomes
CREATE TABLE public.budget_recurring_incomes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  amount NUMERIC NOT NULL DEFAULT 0,
  category TEXT NOT NULL DEFAULT '',
  frequency TEXT NOT NULL DEFAULT 'monthly',
  next_pay_date DATE NOT NULL DEFAULT CURRENT_DATE,
  recurring BOOLEAN NOT NULL DEFAULT true,
  budget_account_id TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT '💰',
  locked BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.budget_recurring_incomes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own budget_recurring_incomes" ON public.budget_recurring_incomes FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Budget User Settings (extra_payment, categories, account types)
CREATE TABLE public.budget_user_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  extra_payment NUMERIC NOT NULL DEFAULT 200,
  subscription_categories JSONB NOT NULL DEFAULT '["Streaming","Music","Software","Cloud Storage","News","Fitness","Insurance","Utilities","Membership","Other"]'::jsonb,
  income_categories JSONB NOT NULL DEFAULT '["Salary","Freelance","Investments","Rental","Business","Other"]'::jsonb,
  account_types JSONB NOT NULL DEFAULT '[{"value":"checking","label":"Checking","icon":"🏦"},{"value":"savings","label":"Savings","icon":"💰"},{"value":"bills","label":"Bills","icon":"📄"},{"value":"credit","label":"Credit Card","icon":"💳"},{"value":"other","label":"Other","icon":"🏧"}]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.budget_user_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own budget_user_settings" ON public.budget_user_settings FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
