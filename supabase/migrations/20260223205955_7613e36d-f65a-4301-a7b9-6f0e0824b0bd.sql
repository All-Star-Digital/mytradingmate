-- Add currency column to budget_bank_accounts
ALTER TABLE public.budget_bank_accounts
ADD COLUMN currency text NOT NULL DEFAULT 'USD';