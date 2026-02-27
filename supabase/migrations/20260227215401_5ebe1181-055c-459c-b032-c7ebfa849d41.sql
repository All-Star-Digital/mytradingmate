ALTER TABLE public.user_quotes 
ADD COLUMN IF NOT EXISTS display_mode text NOT NULL DEFAULT 'manual',
ADD COLUMN IF NOT EXISTS display_pages jsonb NOT NULL DEFAULT '["budget-dashboard"]'::jsonb;