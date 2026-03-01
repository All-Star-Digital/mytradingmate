
-- Development expense categories (admin-managed)
CREATE TABLE public.admin_dev_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT '🏗️',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_dev_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage admin_dev_categories" ON public.admin_dev_categories
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Development / startup expenses
CREATE TABLE public.admin_dev_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL DEFAULT '',
  amount NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  category TEXT NOT NULL DEFAULT 'General',
  icon TEXT NOT NULL DEFAULT '🏗️',
  notes TEXT NOT NULL DEFAULT '',
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  is_recurring BOOLEAN NOT NULL DEFAULT false,
  frequency TEXT NOT NULL DEFAULT 'monthly',
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_dev_expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage admin_dev_expenses" ON public.admin_dev_expenses
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER set_updated_at_admin_dev_expenses
  BEFORE UPDATE ON public.admin_dev_expenses
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
