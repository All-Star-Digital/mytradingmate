
-- Replace the current app_settings SELECT policy with a whitelist approach
DROP POLICY IF EXISTS "Users can read public app_settings" ON public.app_settings;
DROP POLICY IF EXISTS "Authenticated users can read app_settings" ON public.app_settings;

CREATE POLICY "Users can read public app_settings"
ON public.app_settings FOR SELECT
USING (
  auth.role() = 'authenticated' AND
  key IN ('vapid_public_key')
);
