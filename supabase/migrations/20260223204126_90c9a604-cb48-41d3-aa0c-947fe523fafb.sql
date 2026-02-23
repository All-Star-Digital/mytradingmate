
-- Add paused column to budget_categories
ALTER TABLE public.budget_categories ADD COLUMN IF NOT EXISTS paused boolean NOT NULL DEFAULT false;
