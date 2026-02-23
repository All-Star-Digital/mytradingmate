
ALTER TABLE public.budget_categories ADD COLUMN IF NOT EXISTS locked boolean NOT NULL DEFAULT true;
ALTER TABLE public.budget_subscriptions ADD COLUMN IF NOT EXISTS locked boolean NOT NULL DEFAULT true;
ALTER TABLE public.budget_goals ADD COLUMN IF NOT EXISTS locked boolean NOT NULL DEFAULT true;
ALTER TABLE public.budget_debts ADD COLUMN IF NOT EXISTS locked boolean NOT NULL DEFAULT true;
