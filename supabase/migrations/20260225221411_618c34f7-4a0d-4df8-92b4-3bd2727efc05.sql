ALTER TABLE public.budget_debts 
  ADD COLUMN payment_frequency text NOT NULL DEFAULT 'monthly',
  ADD COLUMN next_payment_date date NULL,
  ADD COLUMN account_id text NULL;