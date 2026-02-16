
-- Fix 1: Add UPDATE policy for push_subscriptions
CREATE POLICY "Users can update own push_subscriptions"
ON public.push_subscriptions
FOR UPDATE
USING (auth.uid() = user_id);

-- Fix 3: Add database constraints for input validation
-- Trades: length limits on text fields
ALTER TABLE public.trades
  ADD CONSTRAINT trades_pair_length CHECK (length(pair) <= 50),
  ADD CONSTRAINT trades_direction_values CHECK (direction IN ('long', 'short', 'Long', 'Short', '')),
  ADD CONSTRAINT trades_entry_price_length CHECK (length(entry_price) <= 50),
  ADD CONSTRAINT trades_exit_price_length CHECK (length(exit_price) <= 50),
  ADD CONSTRAINT trades_pnl_length CHECK (length(pnl) <= 50),
  ADD CONSTRAINT trades_notes_length CHECK (length(notes) <= 5000),
  ADD CONSTRAINT trades_self_reflection_length CHECK (length(self_reflection) <= 5000),
  ADD CONSTRAINT trades_commission_length CHECK (length(commission) <= 50),
  ADD CONSTRAINT trades_category_length CHECK (length(category) <= 50);

-- Profiles: length limits
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_display_name_length CHECK (length(display_name) <= 100),
  ADD CONSTRAINT profiles_avatar_url_length CHECK (length(avatar_url) <= 2000),
  ADD CONSTRAINT profiles_default_currency_length CHECK (length(default_currency) <= 10),
  ADD CONSTRAINT profiles_risk_percent_range CHECK (default_risk_percent >= 0 AND default_risk_percent <= 100);

-- Trading accounts: length limits
ALTER TABLE public.trading_accounts
  ADD CONSTRAINT accounts_name_length CHECK (length(name) <= 100),
  ADD CONSTRAINT accounts_currency_length CHECK (length(currency) <= 10),
  ADD CONSTRAINT accounts_platform_length CHECK (length(trading_platform) <= 100),
  ADD CONSTRAINT accounts_capital_positive CHECK (initial_capital >= 0);

-- Asset records: length limits
ALTER TABLE public.asset_records
  ADD CONSTRAINT assets_ticker_length CHECK (length(ticker) <= 50),
  ADD CONSTRAINT assets_asset_type_length CHECK (length(asset_type) <= 50),
  ADD CONSTRAINT assets_quantity_length CHECK (length(quantity) <= 50);

-- DCA settings: value constraints
ALTER TABLE public.dca_settings
  ADD CONSTRAINT dca_contribution_positive CHECK (contribution_amount >= 0),
  ADD CONSTRAINT dca_initial_balance_positive CHECK (initial_balance >= 0),
  ADD CONSTRAINT dca_frequency_values CHECK (frequency IN ('daily', 'weekly', 'biweekly', 'monthly'));
