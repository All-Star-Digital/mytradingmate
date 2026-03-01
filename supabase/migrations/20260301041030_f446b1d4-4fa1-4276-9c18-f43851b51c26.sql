
CREATE TABLE public.drip_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  day_number integer NOT NULL,
  title text NOT NULL DEFAULT '',
  message text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  locked boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.drip_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage drip_messages" ON public.drip_messages
  FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Service role can read drip_messages" ON public.drip_messages
  FOR SELECT USING (true);

-- Seed with existing drip messages
INSERT INTO public.drip_messages (day_number, title, message) VALUES
  (1, '🎉 Welcome to My Trading Mate!', 'Your 7-day free trial has started! Explore the Dashboard, Trade Journal, Calculators, and more. We''re excited to have you on board!'),
  (2, '📊 Have you tried the Dashboard?', 'Track your P&L, win rate, and performance at a glance. Head to the Dashboard to see your trading stats come alive!'),
  (3, '📝 How are you finding it so far?', 'Day 3 of your trial! Have you logged any trades in the Journal? Try the Profit & Risk Calculator to plan your next move.'),
  (4, '🧮 Discover Smart Calculators', 'Position sizing, DCA, Staking, Currency Converter — we''ve got tools for every trading style. Give them a try!'),
  (5, '⏳ Your trial is halfway through!', 'Only 3 days left on your free trial. Make the most of it — explore Goal Planning and the Budget Manager to level up your finances.'),
  (6, '⚡ Time is running out!', 'Just 2 days left on your trial! Don''t lose access to your trading toolkit. Check out our plans to keep going.'),
  (7, '🔔 Final day of your free trial!', 'Your trial ends today! Upgrade now to keep your Dashboard, Journal, Calculators, and all your data. Visit the pricing page to choose a plan.');
