
-- Add locked column to budget_bank_accounts
ALTER TABLE public.budget_bank_accounts ADD COLUMN IF NOT EXISTS locked boolean NOT NULL DEFAULT false;

-- Add payment frequency and next_payment_date to budget_categories
ALTER TABLE public.budget_categories ADD COLUMN IF NOT EXISTS payment_frequency text NOT NULL DEFAULT 'monthly';
ALTER TABLE public.budget_categories ADD COLUMN IF NOT EXISTS next_payment_date date;

-- Add person_id to budget_categories, budget_subscriptions, budget_debts, budget_transactions
ALTER TABLE public.budget_categories ADD COLUMN IF NOT EXISTS person_id text;
ALTER TABLE public.budget_subscriptions ADD COLUMN IF NOT EXISTS person_id text;
ALTER TABLE public.budget_debts ADD COLUMN IF NOT EXISTS person_id text;
ALTER TABLE public.budget_transactions ADD COLUMN IF NOT EXISTS person_id text;
