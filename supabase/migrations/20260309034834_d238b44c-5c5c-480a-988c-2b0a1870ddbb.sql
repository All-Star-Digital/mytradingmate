-- Add synced_to_budget flag to future purchases
ALTER TABLE public.admin_future_purchases
  ADD COLUMN IF NOT EXISTS synced_to_budget boolean NOT NULL DEFAULT false;

-- Create business expenses table (mirrors dev_expenses structure)
CREATE TABLE public.admin_business_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT '',
  amount numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  category text NOT NULL DEFAULT 'General',
  icon text NOT NULL DEFAULT '💼',
  notes text NOT NULL DEFAULT '',
  expense_date text NOT NULL DEFAULT '',
  frequency text NOT NULL DEFAULT 'once',
  is_recurring boolean NOT NULL DEFAULT false,
  receipt_number text NOT NULL DEFAULT '',
  invoice_number text NOT NULL DEFAULT '',
  receipt_url text NOT NULL DEFAULT '',
  locked boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_business_expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage business expenses"
  ON public.admin_business_expenses FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Create business expense categories
CREATE TABLE public.admin_business_expense_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT '',
  icon text NOT NULL DEFAULT '💼',
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_business_expense_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage business expense categories"
  ON public.admin_business_expense_categories FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));