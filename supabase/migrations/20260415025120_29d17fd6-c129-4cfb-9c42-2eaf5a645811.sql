-- Fix UPDATE policy: use auth.role() instead of current_setting('role')
DROP POLICY IF EXISTS "Admins can update user roles" ON public.user_roles;
CREATE POLICY "Admins can update user roles"
ON public.user_roles FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (
  CASE
    WHEN role = 'admin' THEN (SELECT auth.role()) = 'service_role'
    ELSE true
  END
);

-- Fix validate_role_insert trigger function
CREATE OR REPLACE FUNCTION public.validate_role_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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
  IF NEW.role = 'admin' AND (SELECT auth.role()) != 'service_role' THEN
    RAISE EXCEPTION 'Admin role can only be assigned via backend';
  END IF;
  
  RETURN NEW;
END;
$$;