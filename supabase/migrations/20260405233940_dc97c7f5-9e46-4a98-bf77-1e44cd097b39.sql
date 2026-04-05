ALTER TABLE public.admin_payments
  ADD COLUMN IF NOT EXISTS receipt_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS invoice_number text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS receipt_number text NOT NULL DEFAULT '';