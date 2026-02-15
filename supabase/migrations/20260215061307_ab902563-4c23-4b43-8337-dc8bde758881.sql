ALTER TABLE public.trading_accounts ADD COLUMN trading_platform text NOT NULL DEFAULT '';
ALTER TABLE public.trading_accounts ADD COLUMN account_purpose text NOT NULL DEFAULT '';