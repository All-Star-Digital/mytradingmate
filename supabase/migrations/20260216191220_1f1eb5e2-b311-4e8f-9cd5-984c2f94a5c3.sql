
-- Drop the find_user_by_email function that enables user enumeration
DROP FUNCTION IF EXISTS public.find_user_by_email(text);

-- Update RLS policies on account_shares to match by email from auth.jwt()
-- First drop existing policies that reference shared_with_user_id
DROP POLICY IF EXISTS "Shared users can view their shares" ON public.account_shares;
DROP POLICY IF EXISTS "Shared users can update share status" ON public.account_shares;

-- Recreate policies using email matching from JWT claims
CREATE POLICY "Shared users can view their shares"
ON public.account_shares FOR SELECT
USING (auth.jwt() ->> 'email' = shared_with_email);

CREATE POLICY "Shared users can update share status"
ON public.account_shares FOR UPDATE
USING (auth.jwt() ->> 'email' = shared_with_email)
WITH CHECK (auth.jwt() ->> 'email' = shared_with_email);

-- Update RLS on trading_accounts for shared access - use email instead of user_id
DROP POLICY IF EXISTS "Shared users can view shared accounts" ON public.trading_accounts;
CREATE POLICY "Shared users can view shared accounts"
ON public.trading_accounts FOR SELECT
USING (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = trading_accounts.id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
));

-- Update RLS on trades for shared access
DROP POLICY IF EXISTS "Shared users can view shared trades" ON public.trades;
CREATE POLICY "Shared users can view shared trades"
ON public.trades FOR SELECT
USING (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = trades.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
));

DROP POLICY IF EXISTS "Shared editors can insert trades" ON public.trades;
CREATE POLICY "Shared editors can insert trades"
ON public.trades FOR INSERT
WITH CHECK (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = trades.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
    AND account_shares.permission = 'edit'
));

DROP POLICY IF EXISTS "Shared editors can update trades" ON public.trades;
CREATE POLICY "Shared editors can update trades"
ON public.trades FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = trades.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
    AND account_shares.permission = 'edit'
));

-- Update RLS on capital_adjustments for shared access
DROP POLICY IF EXISTS "Shared users can view shared adjustments" ON public.capital_adjustments;
CREATE POLICY "Shared users can view shared adjustments"
ON public.capital_adjustments FOR SELECT
USING (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = capital_adjustments.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
));

DROP POLICY IF EXISTS "Shared editors can insert adjustments" ON public.capital_adjustments;
CREATE POLICY "Shared editors can insert adjustments"
ON public.capital_adjustments FOR INSERT
WITH CHECK (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = capital_adjustments.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
    AND account_shares.permission = 'edit'
));
