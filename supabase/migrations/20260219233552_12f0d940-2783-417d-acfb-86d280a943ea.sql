-- Add UPDATE policy for shared editors on trading_accounts
CREATE POLICY "Shared editors can update account properties"
ON public.trading_accounts FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = trading_accounts.id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
    AND account_shares.permission = 'edit'
))
WITH CHECK (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = trading_accounts.id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
    AND account_shares.permission = 'edit'
));