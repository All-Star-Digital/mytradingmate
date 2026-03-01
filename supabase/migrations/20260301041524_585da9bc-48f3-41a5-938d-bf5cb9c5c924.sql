
-- FAQ table
CREATE TABLE public.faqs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  question text NOT NULL DEFAULT '',
  answer text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  locked boolean NOT NULL DEFAULT false,
  category text NOT NULL DEFAULT 'General',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage faqs" ON public.faqs
  FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated users can read active faqs" ON public.faqs
  FOR SELECT USING (is_active = true);

-- Seed standard FAQs
INSERT INTO public.faqs (question, answer, sort_order, category) VALUES
  ('What is My Trading Mate?', 'My Trading Mate is an all-in-one trading toolkit that includes a dashboard, trade journal, smart calculators, goal planning, and budget management to help you track and improve your trading performance.', 1, 'General'),
  ('How does the 7-day free trial work?', 'Sign up with your email — no credit card required. You get full access to all features for 7 days. At the end of the trial, you can choose a subscription plan to continue.', 2, 'Getting Started'),
  ('What subscription plans are available?', 'We offer Bronze, Silver, Gold, and Platinum tiers. Each tier unlocks additional features. Visit the pricing page for a full comparison of what''s included in each plan.', 3, 'Billing'),
  ('Can I cancel my subscription at any time?', 'Yes, you can cancel anytime. Your access continues until the end of your current billing period. No hidden fees or commitments.', 4, 'Billing'),
  ('How do I log a trade?', 'Navigate to the Trade Journal from the sidebar, click "Add Trade", fill in the details (pair, direction, entry/exit prices, etc.) and save. Your P&L will be calculated automatically.', 5, 'Features'),
  ('What calculators are available?', 'Position Sizing, Profit & Risk, DCA (Dollar Cost Averaging), Staking, Currency Converter, and Asset Value Calculator. Each is designed for different trading scenarios.', 6, 'Features'),
  ('How does the Budget Manager work?', 'The Budget Manager helps you track income, expenses, subscriptions, savings goals, and debt repayment. Set up your accounts, add recurring items, and monitor your financial health from the dashboard.', 7, 'Features'),
  ('Is my data secure?', 'Absolutely. All data is encrypted in transit and at rest. We use industry-standard authentication and row-level security to ensure only you can access your information.', 8, 'Security'),
  ('Can I share my trading account with someone?', 'Yes! You can share individual trading accounts with other users via email. You control the permission level — view-only or full edit access.', 9, 'Features'),
  ('How do I contact support?', 'Use the "Contact Admin" section in the sidebar. You can report bugs, suggest features, apply to become a referrer, or send a general enquiry.', 10, 'Support'),
  ('What is the Goal Planning feature?', 'Goal Planning lets you create a multi-year plan broken down into yearly, quarterly, monthly, weekly, and daily goals. Track progress with streaks, celebrations, and recurring task management.', 11, 'Features'),
  ('Do you offer referral programs?', 'Yes! Platinum tier members can apply to become referrers. Share your unique code with others and earn rewards when they subscribe.', 12, 'Billing');

-- Coming Soon features table
CREATE TABLE public.coming_soon_features (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  release_date date,
  status text NOT NULL DEFAULT 'planned',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  locked boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.coming_soon_features ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage coming_soon_features" ON public.coming_soon_features
  FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated users can read active coming_soon" ON public.coming_soon_features
  FOR SELECT USING (is_active = true);
