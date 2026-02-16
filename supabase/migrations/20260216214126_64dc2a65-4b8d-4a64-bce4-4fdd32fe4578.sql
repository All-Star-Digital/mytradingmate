CREATE POLICY "Shared editors can delete trades"
ON public.trades FOR DELETE
USING (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = trades.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
    AND account_shares.permission = 'edit'
));