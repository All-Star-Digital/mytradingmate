
-- DCA settings per user
CREATE TABLE public.dca_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  initial_balance NUMERIC NOT NULL DEFAULT 0,
  contribution_amount NUMERIC NOT NULL DEFAULT 0,
  frequency TEXT NOT NULL DEFAULT 'weekly',
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  alert_days_before INTEGER NOT NULL DEFAULT 3,
  alert_on_day BOOLEAN NOT NULL DEFAULT true,
  is_locked BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.dca_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own dca_settings" ON public.dca_settings FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own dca_settings" ON public.dca_settings FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own dca_settings" ON public.dca_settings FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own dca_settings" ON public.dca_settings FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER update_dca_settings_updated_at
  BEFORE UPDATE ON public.dca_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Push subscriptions per user/device
CREATE TABLE public.push_subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own push_subscriptions" ON public.push_subscriptions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own push_subscriptions" ON public.push_subscriptions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own push_subscriptions" ON public.push_subscriptions FOR DELETE USING (auth.uid() = user_id);

-- Unique constraint to prevent duplicate subscriptions
CREATE UNIQUE INDEX idx_push_subscriptions_endpoint ON public.push_subscriptions(user_id, endpoint);

-- App-wide settings (e.g. VAPID keys)
CREATE TABLE public.app_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  value TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- VAPID keys need to be readable by authenticated users (public key) and service role (private key)
CREATE POLICY "Authenticated users can read app_settings" ON public.app_settings FOR SELECT USING (auth.role() = 'authenticated');
