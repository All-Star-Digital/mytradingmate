
-- Create trading_accounts table
CREATE TABLE public.trading_accounts (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  name text NOT NULL,
  initial_capital numeric NOT NULL DEFAULT 10000,
  is_locked boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.trading_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own accounts" ON public.trading_accounts FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own accounts" ON public.trading_accounts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own accounts" ON public.trading_accounts FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own accounts" ON public.trading_accounts FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER update_trading_accounts_updated_at
  BEFORE UPDATE ON public.trading_accounts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Add account_id to trades (nullable initially for migration)
ALTER TABLE public.trades ADD COLUMN account_id uuid REFERENCES public.trading_accounts(id) ON DELETE CASCADE;

-- Add account_id to capital_adjustments (nullable initially for migration)
ALTER TABLE public.capital_adjustments ADD COLUMN account_id uuid REFERENCES public.trading_accounts(id) ON DELETE CASCADE;

-- Add account_id to category_tickers
ALTER TABLE public.category_tickers ADD COLUMN account_id uuid REFERENCES public.trading_accounts(id) ON DELETE CASCADE;

-- Migrate: create a default account per user from capital_settings, then link existing data
DO $$
DECLARE
  cs RECORD;
  new_account_id uuid;
BEGIN
  FOR cs IN SELECT * FROM public.capital_settings LOOP
    INSERT INTO public.trading_accounts (user_id, name, initial_capital, is_locked)
    VALUES (cs.user_id, 'Default Account', cs.initial_capital, cs.is_locked)
    RETURNING id INTO new_account_id;

    UPDATE public.trades SET account_id = new_account_id WHERE user_id = cs.user_id AND account_id IS NULL;
    UPDATE public.capital_adjustments SET account_id = new_account_id WHERE user_id = cs.user_id AND account_id IS NULL;
    UPDATE public.category_tickers SET account_id = new_account_id WHERE user_id = cs.user_id AND account_id IS NULL;
  END LOOP;
END $$;
