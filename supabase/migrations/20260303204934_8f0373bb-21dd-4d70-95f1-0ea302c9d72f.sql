
-- Funnels table
CREATE TABLE public.funnels (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_by UUID NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  icon TEXT NOT NULL DEFAULT '🚀',
  locked BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.funnels ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage funnels"
  ON public.funnels FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Funnel pages table
CREATE TABLE public.funnel_pages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  funnel_id UUID NOT NULL REFERENCES public.funnels(id) ON DELETE CASCADE,
  created_by UUID NOT NULL,
  slug TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  template TEXT NOT NULL DEFAULT 'hero-cta',
  is_published BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  page_content JSONB NOT NULL DEFAULT '{
    "headline": "",
    "subheadline": "",
    "body": "",
    "cta_text": "Start Free Trial",
    "cta_url": "/auth",
    "hero_color": "hsl(217, 91%, 60%)",
    "features": [],
    "utm_source": "",
    "utm_medium": "",
    "utm_campaign": "",
    "utm_content": "",
    "utm_term": ""
  }'::jsonb,
  locked BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(slug)
);

ALTER TABLE public.funnel_pages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage funnel_pages"
  ON public.funnel_pages FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Public read for published pages (needed for visitors)
CREATE POLICY "Anyone can read published funnel_pages"
  ON public.funnel_pages FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

-- Public read for funnels linked to published pages
CREATE POLICY "Anyone can read active funnels"
  ON public.funnels FOR SELECT
  TO anon, authenticated
  USING (status = 'active');
