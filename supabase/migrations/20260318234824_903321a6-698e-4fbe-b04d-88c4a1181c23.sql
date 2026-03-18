
-- Admin contacts table
CREATE TABLE public.admin_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID NOT NULL,
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  business_name TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  avatar_color TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Admin contact activities table (timeline)
CREATE TABLE public.admin_contact_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id UUID NOT NULL REFERENCES public.admin_contacts(id) ON DELETE CASCADE,
  created_by UUID NOT NULL,
  activity_type TEXT NOT NULL DEFAULT 'note',
  subject TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Admin contact categories (custom)
CREATE TABLE public.admin_contact_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT '📁',
  color TEXT NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE public.admin_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_contact_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_contact_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage contacts" ON public.admin_contacts
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins manage contact activities" ON public.admin_contact_activities
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins manage contact categories" ON public.admin_contact_categories
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Updated_at trigger
CREATE TRIGGER admin_contacts_updated_at
  BEFORE UPDATE ON public.admin_contacts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Insert default categories
INSERT INTO public.admin_contact_categories (created_by, name, icon, color, sort_order) VALUES
  ('00000000-0000-0000-0000-000000000000', 'Referrer', '🤝', '#8b5cf6', 0),
  ('00000000-0000-0000-0000-000000000000', 'Marketer', '📣', '#f59e0b', 1),
  ('00000000-0000-0000-0000-000000000000', 'Partner', '🏢', '#3b82f6', 2),
  ('00000000-0000-0000-0000-000000000000', 'Vendor', '🛒', '#10b981', 3),
  ('00000000-0000-0000-0000-000000000000', 'Client', '👤', '#ec4899', 4);
