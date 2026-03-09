CREATE TABLE public.admin_future_purchase_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT '',
  icon text NOT NULL DEFAULT '🛒',
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_future_purchase_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage future purchase categories"
  ON public.admin_future_purchase_categories FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));