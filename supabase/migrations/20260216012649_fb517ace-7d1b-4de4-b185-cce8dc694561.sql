-- Fix: Restrict app_settings so authenticated users cannot read private/secret keys
DROP POLICY IF EXISTS "Authenticated users can read app_settings" ON public.app_settings;

CREATE POLICY "Users can read public app_settings"
ON public.app_settings
FOR SELECT
TO authenticated
USING (key NOT LIKE '%private%' AND key NOT LIKE '%secret%');
