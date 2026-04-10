-- Fix 1: Restrict avatars SELECT policy to authenticated role only
DROP POLICY IF EXISTS "Users can view own or shared avatars" ON storage.objects;
CREATE POLICY "Users can view own or shared avatars"
ON storage.objects FOR SELECT
TO authenticated
USING (
  (bucket_id = 'avatars') AND (
    ((auth.uid())::text = (storage.foldername(name))[1])
    OR (EXISTS (
      SELECT 1 FROM account_shares
      WHERE shared_with_email = (auth.jwt() ->> 'email')
        AND status = 'accepted'
        AND (owner_id)::text = (storage.foldername(objects.name))[1]
    ))
  )
);

-- Fix 2: Replace user_roles UPDATE policy with WITH CHECK preventing admin role assignment via client
DROP POLICY IF EXISTS "Admins can update user roles" ON public.user_roles;
CREATE POLICY "Admins can update user roles"
ON public.user_roles FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (
  -- Prevent assigning admin role unless caller is service_role
  CASE
    WHEN role = 'admin' THEN current_setting('role', true) = 'service_role'
    ELSE true
  END
);