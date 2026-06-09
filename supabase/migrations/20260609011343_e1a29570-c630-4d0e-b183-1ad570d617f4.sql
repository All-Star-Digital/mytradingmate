-- Harden referral_signups: restrictive SELECT guard (admin-only)
CREATE POLICY "Restrict referral_signups reads to admins"
ON public.referral_signups
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- Harden admin_survey_responses: restrictive SELECT guard (admin-only)
CREATE POLICY "Restrict survey response reads to admins"
ON public.admin_survey_responses
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- Harden trial_signups: restrictive SELECT guard (own row or admin)
CREATE POLICY "Restrict trial signup reads to owner or admin"
ON public.trial_signups
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role));