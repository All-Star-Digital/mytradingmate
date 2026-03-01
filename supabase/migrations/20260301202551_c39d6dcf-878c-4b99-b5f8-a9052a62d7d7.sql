
-- Campaign categories for grouping
CREATE TABLE public.admin_campaign_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT '',
  icon text NOT NULL DEFAULT '📧',
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_campaign_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage admin_campaign_categories"
  ON public.admin_campaign_categories FOR ALL
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

-- Campaigns table
CREATE TABLE public.admin_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid REFERENCES public.admin_campaign_categories(id) ON DELETE SET NULL,
  name text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft',
  locked boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT false,
  flow_type text NOT NULL DEFAULT 'drip',
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_campaigns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage admin_campaigns"
  ON public.admin_campaigns FOR ALL
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

-- Auto-update updated_at
CREATE TRIGGER update_admin_campaigns_updated_at
  BEFORE UPDATE ON public.admin_campaigns
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
