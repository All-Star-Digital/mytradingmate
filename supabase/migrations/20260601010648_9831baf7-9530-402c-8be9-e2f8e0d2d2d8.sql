CREATE OR REPLACE FUNCTION public.admin_lookup_admin_by_email(lookup_email text)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid;
BEGIN
  SELECT u.id INTO uid
  FROM auth.users u
  JOIN public.user_roles r ON r.user_id = u.id AND r.role = 'admin'
  WHERE lower(u.email) = lower(trim(lookup_email))
  LIMIT 1;
  RETURN uid;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_lookup_admin_by_email(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_lookup_admin_by_email(text) FROM anon;
REVOKE ALL ON FUNCTION public.admin_lookup_admin_by_email(text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.admin_lookup_admin_by_email(text) TO service_role;