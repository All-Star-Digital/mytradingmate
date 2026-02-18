
-- Allow shared users to view category_tickers
CREATE POLICY "Shared users can view shared category_tickers"
ON public.category_tickers FOR SELECT
USING (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = category_tickers.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
));

-- Allow shared editors to insert category_tickers
CREATE POLICY "Shared editors can insert category_tickers"
ON public.category_tickers FOR INSERT
WITH CHECK (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = category_tickers.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
    AND account_shares.permission = 'edit'
));

-- Allow shared editors to update category_tickers
CREATE POLICY "Shared editors can update category_tickers"
ON public.category_tickers FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = category_tickers.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
    AND account_shares.permission = 'edit'
));

-- Allow shared editors to delete category_tickers
CREATE POLICY "Shared editors can delete category_tickers"
ON public.category_tickers FOR DELETE
USING (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = category_tickers.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
    AND account_shares.permission = 'edit'
));
