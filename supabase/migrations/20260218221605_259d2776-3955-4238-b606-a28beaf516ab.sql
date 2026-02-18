-- Add missing DELETE policy for shared editors on capital_adjustments
CREATE POLICY "Shared editors can delete adjustments"
ON public.capital_adjustments FOR DELETE
USING (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = capital_adjustments.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
    AND account_shares.permission = 'edit'
));