ALTER TABLE public.funnel_products
ADD COLUMN IF NOT EXISTS locked boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS status text DEFAULT 'draft';

-- Migrate existing is_active data to status
UPDATE public.funnel_products SET status = CASE WHEN is_active = true THEN 'active' WHEN is_active = false THEN 'inactive' ELSE 'draft' END;

-- Drop old column
ALTER TABLE public.funnel_products DROP COLUMN IF EXISTS is_active;