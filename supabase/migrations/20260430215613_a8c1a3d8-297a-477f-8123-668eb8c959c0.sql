-- 1) Prevent admin escalation via UPDATE on user_roles.
-- Existing validate_role_insert only fires on INSERT. Add UPDATE protection.
CREATE OR REPLACE FUNCTION public.validate_role_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Block any role escalation to/from admin unless caller is service_role
  IF (NEW.role = 'admin' OR OLD.role = 'admin')
     AND (SELECT auth.role()) <> 'service_role' THEN
    RAISE EXCEPTION 'Admin role changes can only be performed via backend';
  END IF;

  -- Non-admin role changes still require admin caller
  IF NOT has_role(auth.uid(), 'admin'::app_role)
     AND (SELECT auth.role()) <> 'service_role' THEN
    RAISE EXCEPTION 'Only admins can modify roles';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_role_update ON public.user_roles;
CREATE TRIGGER trg_validate_role_update
BEFORE UPDATE ON public.user_roles
FOR EACH ROW
EXECUTE FUNCTION public.validate_role_update();

-- Also block DELETE of admin rows from non-service-role
CREATE OR REPLACE FUNCTION public.validate_role_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.role = 'admin' AND (SELECT auth.role()) <> 'service_role' THEN
    RAISE EXCEPTION 'Admin role removal can only be performed via backend';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_role_delete ON public.user_roles;
CREATE TRIGGER trg_validate_role_delete
BEFORE DELETE ON public.user_roles
FOR EACH ROW
EXECUTE FUNCTION public.validate_role_delete();