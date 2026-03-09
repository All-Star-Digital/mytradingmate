CREATE TABLE public.admin_future_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT '',
  amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  category text NOT NULL DEFAULT 'General',
  icon text NOT NULL DEFAULT '🛒',
  notes text NOT NULL DEFAULT '',
  purchase_date text NOT NULL DEFAULT '',
  priority text NOT NULL DEFAULT 'medium',
  status text NOT NULL DEFAULT 'planned',
  receipt_number text NOT NULL DEFAULT '',
  invoice_number text NOT NULL DEFAULT '',
  receipt_url text NOT NULL DEFAULT '',
  locked boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_future_purchases ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage future purchases"
  ON public.admin_future_purchases FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));