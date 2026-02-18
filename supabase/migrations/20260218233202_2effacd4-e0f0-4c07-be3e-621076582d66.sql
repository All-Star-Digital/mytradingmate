
CREATE POLICY "Shared users can view shared strategies"
ON public.option_strategies FOR SELECT
USING (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = option_strategies.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
));

CREATE POLICY "Shared editors can insert strategies"
ON public.option_strategies FOR INSERT
WITH CHECK (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = option_strategies.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
    AND account_shares.permission = 'edit'
));

CREATE POLICY "Shared editors can update strategies"
ON public.option_strategies FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = option_strategies.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
    AND account_shares.permission = 'edit'
));

CREATE POLICY "Shared editors can delete strategies"
ON public.option_strategies FOR DELETE
USING (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = option_strategies.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
    AND account_shares.permission = 'edit'
));
