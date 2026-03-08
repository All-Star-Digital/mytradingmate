ALTER TABLE public.admin_payments ADD COLUMN IF NOT EXISTS confirmed boolean NOT NULL DEFAULT false;
ALTER TABLE public.admin_income ADD COLUMN IF NOT EXISTS confirmed boolean NOT NULL DEFAULT false;