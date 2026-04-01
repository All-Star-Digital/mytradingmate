ALTER TABLE public.budget_business_expenses
  ADD COLUMN categories text[] NOT NULL DEFAULT '{}';

-- Migrate existing single category data into the new array column
UPDATE public.budget_business_expenses
SET categories = ARRAY[category]
WHERE category IS NOT NULL AND category != '';
