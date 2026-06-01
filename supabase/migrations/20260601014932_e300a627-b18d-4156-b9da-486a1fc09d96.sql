-- 1. Referral codes: add a RESTRICTIVE policy so only admins can read referrer PII
CREATE POLICY "Only admins can read referral_codes"
ON public.referral_codes
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- 2. Tier change events: drop the redundant user-facing SELECT policy that exposed user_email.
-- The existing RESTRICTIVE admin policy already gates all access; this makes intent explicit and admin-only.
DROP POLICY IF EXISTS "Users can view their own tier change events" ON public.tier_change_events;