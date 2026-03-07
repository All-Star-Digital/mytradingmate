
-- Static pages table for admin-editable page content
CREATE TABLE public.static_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  page_content jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.static_pages ENABLE ROW LEVEL SECURITY;

-- Admins can do everything
CREATE POLICY "Admins can manage static pages" ON public.static_pages
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Everyone can read active pages (public-facing)
CREATE POLICY "Anyone can read active static pages" ON public.static_pages
  FOR SELECT TO anon, authenticated
  USING (is_active = true);

-- Seed with existing pages
INSERT INTO public.static_pages (slug, title, description, page_content) VALUES
(
  'sales',
  'Sales Page',
  'Main sales page with 7-day free trial signup',
  '{
    "hero_badge": "7-Day Free Trial — No Credit Card Required",
    "hero_headline": "Your Complete Trading Toolkit",
    "hero_headline_highlight": "Trading Toolkit",
    "hero_subtitle": "Track trades, manage risk, plan goals, and grow your portfolio — all in one powerful, beautifully designed app.",
    "primary_cta_text": "Start Free Trial",
    "primary_cta_link": "#trial-signup",
    "secondary_cta_text": "View Pricing",
    "secondary_cta_link": "#pricing",
    "features_title": "Everything You Need to Trade Smarter",
    "features_title_highlight": "Trade Smarter",
    "features_subtitle": "Click any feature to see a preview 👇",
    "show_trial_form": true,
    "show_trial_banner": true,
    "show_pricing": true,
    "bottom_cta_title": "Start Your Trading Journey Today",
    "bottom_cta_subtitle": "Join traders who are already using My Trading Mate to track, plan, and grow.",
    "bottom_cta_button": "Start Your Free Trial",
    "bottom_cta_link": "#trial-signup"
  }'::jsonb
),
(
  'checkitout',
  'Check It Out Page',
  'Lead generation landing page with contact form',
  '{
    "hero_badge": "",
    "hero_headline": "Your Complete Trading Toolkit",
    "hero_headline_highlight": "Trading Toolkit",
    "hero_subtitle": "Track trades, manage risk, plan goals, and grow your portfolio — all in one powerful, beautifully designed app.",
    "primary_cta_text": "Want To Know More",
    "primary_cta_link": "#contact",
    "secondary_cta_text": "View Pricing",
    "secondary_cta_link": "#pricing",
    "features_title": "Everything You Need to Trade Smarter",
    "features_title_highlight": "Trade Smarter",
    "features_subtitle": "Click any feature to see a preview 👇",
    "show_trial_form": false,
    "show_trial_banner": false,
    "show_pricing": true,
    "show_contact_form": true,
    "bottom_cta_title": "Ready to Take Your Trading to the Next Level?",
    "bottom_cta_subtitle": "Get in touch and discover how My Trading Mate can transform your trading workflow.",
    "bottom_cta_button": "Want To Know More",
    "bottom_cta_link": "#contact",
    "contact_email": "nikkii@mytradingmate.app"
  }'::jsonb
);
