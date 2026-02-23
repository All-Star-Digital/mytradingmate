ALTER TABLE public.budget_categories
  ADD COLUMN currency text NOT NULL DEFAULT 'USD',
  ADD COLUMN account_id text DEFAULT NULL;
