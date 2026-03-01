
ALTER TABLE public.admin_expenses 
ADD COLUMN IF NOT EXISTS document_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS locked boolean NOT NULL DEFAULT false;

ALTER TABLE public.admin_income
ADD COLUMN IF NOT EXISTS locked boolean NOT NULL DEFAULT false;

ALTER TABLE public.admin_payments
ADD COLUMN IF NOT EXISTS locked boolean NOT NULL DEFAULT false;
