
-- Add receipt/invoice fields to admin_dev_expenses
ALTER TABLE public.admin_dev_expenses 
  ADD COLUMN IF NOT EXISTS receipt_number text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS invoice_number text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS receipt_url text NOT NULL DEFAULT '';

-- Create storage bucket for receipts/invoices
INSERT INTO storage.buckets (id, name, public) 
VALUES ('admin-receipts', 'admin-receipts', false)
ON CONFLICT (id) DO NOTHING;

-- RLS for admin-receipts bucket
CREATE POLICY "Admins can manage admin receipts"
ON storage.objects
FOR ALL
USING (bucket_id = 'admin-receipts' AND has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (bucket_id = 'admin-receipts' AND has_role(auth.uid(), 'admin'::app_role));
