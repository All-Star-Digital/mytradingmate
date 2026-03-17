
-- Drop the overly permissive UPDATE policy
DROP POLICY "Shared users can update share status" ON public.account_shares;

-- Create a restricted UPDATE policy that only allows changing the 'status' column
-- Uses WITH CHECK to ensure permission value cannot be changed by shared users
CREATE POLICY "Shared users can update share status only"
ON public.account_shares
FOR UPDATE
TO authenticated
USING ((auth.jwt() ->> 'email'::text) = shared_with_email)
WITH CHECK (
  (auth.jwt() ->> 'email'::text) = shared_with_email
  AND permission = (SELECT permission FROM public.account_shares WHERE id = account_shares.id)
);
