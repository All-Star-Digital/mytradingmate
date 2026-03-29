
-- 1. FIX: user_roles privilege escalation
-- Replace the INSERT policy to restrict to service_role only (trigger handles default assignment)
-- Admin role management should go through edge functions with service_role
DROP POLICY IF EXISTS "Admins can insert roles" ON public.user_roles;

-- Add a validation trigger to prevent non-service-role from inserting admin roles
CREATE OR REPLACE FUNCTION public.validate_role_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  -- The handle_new_user_role trigger (SECURITY DEFINER) inserts 'user' role on signup
  -- For any other insertion, require the caller to be an admin
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins can assign roles';
  END IF;
  
  -- Prevent assigning admin role via client SDK - must use service_role
  IF NEW.role = 'admin' AND current_setting('role', true) != 'service_role' THEN
    RAISE EXCEPTION 'Admin role can only be assigned via backend';
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER validate_role_insert_trigger
  BEFORE INSERT ON public.user_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_role_insert();

-- 2. FIX: app_settings - restrict SELECT to known safe keys only
DROP POLICY IF EXISTS "Users can read public app_settings" ON public.app_settings;
CREATE POLICY "Users can read public app_settings"
  ON public.app_settings
  FOR SELECT
  TO authenticated
  USING (is_public = true AND key IN ('cron_secret', 'site_name', 'maintenance_mode'));

-- Actually cron_secret should NOT be public readable. Let me fix that:
DROP POLICY IF EXISTS "Users can read public app_settings" ON public.app_settings;
CREATE POLICY "Users can read safe public app_settings"
  ON public.app_settings
  FOR SELECT
  TO authenticated
  USING (is_public = true AND key NOT IN ('cron_secret'));
