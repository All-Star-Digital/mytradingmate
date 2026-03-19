
-- Fix 1: Restrict survey response INSERT to prevent identity spoofing
DROP POLICY IF EXISTS "Anyone can submit survey responses" ON public.admin_survey_responses;

CREATE POLICY "Anyone can submit survey responses"
ON public.admin_survey_responses
FOR INSERT
TO anon, authenticated
WITH CHECK (
  (respondent_user_id IS NULL OR respondent_user_id = auth.uid())
  AND (respondent_email = '' OR respondent_email = coalesce(auth.jwt() ->> 'email', respondent_email))
);

-- Fix 2: Add guard to has_role to prevent admin enumeration
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Non-admin users can only check their own role
  IF _user_id != auth.uid() AND NOT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'
  ) THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  );
END;
$$;
