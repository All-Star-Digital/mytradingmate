-- Add purchase currency column to asset_records
ALTER TABLE public.asset_records ADD COLUMN purchase_currency text NOT NULL DEFAULT 'USD';