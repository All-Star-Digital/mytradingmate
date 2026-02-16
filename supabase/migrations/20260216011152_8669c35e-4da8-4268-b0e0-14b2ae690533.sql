
-- Add staking columns to trades table
ALTER TABLE public.trades
  ADD COLUMN is_staking boolean NOT NULL DEFAULT false,
  ADD COLUMN staking_date date,
  ADD COLUMN staking_type text NOT NULL DEFAULT '' ,
  ADD COLUMN staking_amount text NOT NULL DEFAULT '',
  ADD COLUMN staking_apr text NOT NULL DEFAULT '',
  ADD COLUMN staking_returns text NOT NULL DEFAULT '',
  ADD COLUMN staking_returns_type text NOT NULL DEFAULT 'dollar';
