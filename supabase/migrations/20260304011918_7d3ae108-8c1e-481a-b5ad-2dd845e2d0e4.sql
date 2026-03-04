
-- Business goal categories (editable by admin)
CREATE TABLE public.admin_business_goal_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL,
  name text NOT NULL DEFAULT '',
  icon text NOT NULL DEFAULT '📌',
  color text NOT NULL DEFAULT 'hsl(217, 91%, 60%)',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_business_goal_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage admin_business_goal_categories"
  ON public.admin_business_goal_categories FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

-- Business goals
CREATE TABLE public.admin_business_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL,
  title text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  category_id uuid REFERENCES public.admin_business_goal_categories(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'not_started',
  priority text NOT NULL DEFAULT 'medium',
  progress integer NOT NULL DEFAULT 0,
  target_date date,
  completed_at timestamptz,
  locked boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_business_goals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage admin_business_goals"
  ON public.admin_business_goals FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

-- Auto-update updated_at
CREATE TRIGGER update_admin_business_goals_updated_at
  BEFORE UPDATE ON public.admin_business_goals
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
