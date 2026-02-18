-- Fix 1: Add missing DELETE policy to capital_settings
CREATE POLICY "Users can delete own capital" 
ON public.capital_settings 
FOR DELETE 
USING (auth.uid() = user_id);

-- Fix 2: Remove any VAPID private key stored in app_settings
DELETE FROM public.app_settings WHERE key = 'vapid_private_key';

-- Fix 3: Tighten app_settings RLS to explicitly block private keys
DROP POLICY IF EXISTS "Users can read public app_settings" ON public.app_settings;
CREATE POLICY "Users can read public app_settings" 
ON public.app_settings 
FOR SELECT 
USING (
  auth.role() = 'authenticated' 
  AND key NOT LIKE '%private%'
);