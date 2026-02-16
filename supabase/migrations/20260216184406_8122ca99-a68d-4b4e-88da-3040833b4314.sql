
-- Add account_name to account_shares so shared users can see the name before accepting
ALTER TABLE public.account_shares ADD COLUMN account_name text NOT NULL DEFAULT '';
