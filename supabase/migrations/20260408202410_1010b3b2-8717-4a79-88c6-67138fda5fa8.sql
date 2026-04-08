ALTER TABLE public.funnel_products
ADD COLUMN IF NOT EXISTS price_monthly numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS price_quarterly numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS price_yearly numeric DEFAULT 0;