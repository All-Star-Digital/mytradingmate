
ALTER TABLE public.budget_business_expenses
  ADD COLUMN is_recurring BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN payment_frequency TEXT NOT NULL DEFAULT 'monthly',
  ADD COLUMN next_payment_date TEXT,
  ADD COLUMN paused BOOLEAN NOT NULL DEFAULT false;
