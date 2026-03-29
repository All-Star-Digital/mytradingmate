
-- Fix validate_role_insert to allow the handle_new_user_role trigger to work
-- That trigger inserts role='user' during signup when auth.uid() may not be the inserting user
CREATE OR REPLACE FUNCTION public.validate_role_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  -- Allow default 'user' role assignment (from handle_new_user_role trigger)
  IF NEW.role = 'user' THEN
    RETURN NEW;
  END IF;
  
  -- For non-user roles, require admin
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins can assign roles';
  END IF;
  
  -- Prevent assigning admin role via client SDK - must use service_role/backend
  IF NEW.role = 'admin' AND current_setting('role', true) != 'service_role' THEN
    RAISE EXCEPTION 'Admin role can only be assigned via backend';
  END IF;
  
  RETURN NEW;
END;
$$;
