ALTER TABLE public.budget_categories
  ADD COLUMN due_date integer DEFAULT NULL,
  ADD COLUMN is_recurring boolean NOT NULL DEFAULT false;
