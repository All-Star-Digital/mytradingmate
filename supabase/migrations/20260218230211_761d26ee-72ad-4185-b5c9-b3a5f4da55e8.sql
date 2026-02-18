
-- Fix 1: Switch app_settings RLS from blacklist pattern to whitelist with is_public column
ALTER TABLE public.app_settings ADD COLUMN is_public BOOLEAN NOT NULL DEFAULT false;

-- Mark vapid_public_key as public
UPDATE public.app_settings SET is_public = true WHERE key = 'vapid_public_key';

-- Replace the pattern-based policy with whitelist policy
DROP POLICY IF EXISTS "Users can read public app_settings" ON public.app_settings;
CREATE POLICY "Users can read public app_settings" 
ON public.app_settings 
FOR SELECT 
USING (auth.role() = 'authenticated' AND is_public = true);
