DROP POLICY IF EXISTS "Shared users can update share status only" ON public.account_shares;

CREATE POLICY "Shared users can update share status only"
ON public.account_shares
FOR UPDATE
TO authenticated
USING (
  (auth.jwt() ->> 'email'::text) = shared_with_email
)
WITH CHECK (
  (auth.jwt() ->> 'email'::text) = shared_with_email
  AND account_id = (SELECT s.account_id FROM public.account_shares s WHERE s.id = account_shares.id)
  AND owner_id = (SELECT s.owner_id FROM public.account_shares s WHERE s.id = account_shares.id)
  AND permission = (SELECT s.permission FROM public.account_shares s WHERE s.id = account_shares.id)
  AND shared_with_email = (SELECT s.shared_with_email FROM public.account_shares s WHERE s.id = account_shares.id)
);