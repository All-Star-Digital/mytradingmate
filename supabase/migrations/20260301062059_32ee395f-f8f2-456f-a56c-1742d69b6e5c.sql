
-- SLA rules for contact submissions (response time targets per category)
CREATE TABLE public.admin_sla_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL UNIQUE,
  response_hours INTEGER NOT NULL DEFAULT 48,
  resolution_hours INTEGER NOT NULL DEFAULT 168,
  priority_boost_hours INTEGER NOT NULL DEFAULT 0,
  notify_on_breach BOOLEAN NOT NULL DEFAULT true,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_sla_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage admin_sla_rules"
  ON public.admin_sla_rules FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

-- Calendar/notification rules for coming soon features
CREATE TABLE public.admin_feature_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_id UUID REFERENCES public.coming_soon_features(id) ON DELETE CASCADE NOT NULL,
  start_work_date DATE,
  target_complete_date DATE,
  notify_days_before_start INTEGER NOT NULL DEFAULT 3,
  notify_days_before_deadline INTEGER NOT NULL DEFAULT 7,
  notify_on_overdue BOOLEAN NOT NULL DEFAULT true,
  notes TEXT NOT NULL DEFAULT '',
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_feature_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage admin_feature_rules"
  ON public.admin_feature_rules FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));
