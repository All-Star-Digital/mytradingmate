
-- Add options-specific columns to trades table
ALTER TABLE public.trades
  ADD COLUMN is_option BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN option_strategy TEXT NOT NULL DEFAULT '',
  ADD COLUMN trade_type TEXT NOT NULL DEFAULT '',
  ADD COLUMN call_put TEXT NOT NULL DEFAULT '',
  ADD COLUMN expiry_date DATE,
  ADD COLUMN strike_1 TEXT NOT NULL DEFAULT '',
  ADD COLUMN strike_2 TEXT NOT NULL DEFAULT '',
  ADD COLUMN max_profit TEXT NOT NULL DEFAULT '',
  ADD COLUMN max_loss TEXT NOT NULL DEFAULT '',
  ADD COLUMN trade_status TEXT NOT NULL DEFAULT '';

-- Create option_strategies table for user-defined strategies
CREATE TABLE public.option_strategies (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  account_id UUID REFERENCES public.trading_accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.option_strategies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own strategies"
  ON public.option_strategies FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own strategies"
  ON public.option_strategies FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own strategies"
  ON public.option_strategies FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own strategies"
  ON public.option_strategies FOR DELETE
  USING (auth.uid() = user_id);
