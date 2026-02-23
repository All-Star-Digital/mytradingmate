
ALTER TABLE public.budget_recurring_incomes ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'USD';
ALTER TABLE public.budget_transactions ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'USD';
ALTER TABLE public.budget_debts ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'USD';
ALTER TABLE public.budget_goals ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'USD';
