CREATE TABLE public.admin_email_ctas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  cta_type TEXT NOT NULL DEFAULT 'button',
  button_text TEXT NOT NULL DEFAULT 'Click Here',
  button_url TEXT NOT NULL DEFAULT '#',
  button_color TEXT NOT NULL DEFAULT '#0066FF',
  button_text_color TEXT NOT NULL DEFAULT '#FFFFFF',
  button_border_radius TEXT NOT NULL DEFAULT '8px',
  headline TEXT NOT NULL DEFAULT '',
  subtitle TEXT NOT NULL DEFAULT '',
  background_color TEXT NOT NULL DEFAULT '#F5F5F5',
  locked BOOLEAN NOT NULL DEFAULT false,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_email_ctas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage email CTAs"
ON public.admin_email_ctas
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_admin_email_ctas_updated_at
  BEFORE UPDATE ON public.admin_email_ctas
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();