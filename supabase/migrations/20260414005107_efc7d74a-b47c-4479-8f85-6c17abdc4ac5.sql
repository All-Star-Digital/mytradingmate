-- Fix 1: Remove the overly permissive UPDATE policy on user_roles
-- The "Admins can update roles" policy has no role-value restriction,
-- allowing admins to assign admin role without service_role.
-- Keep only "Admins can update user roles" which requires service_role for admin assignment.
DROP POLICY IF EXISTS "Admins can update roles" ON public.user_roles;

-- Fix 2: Add missing UPDATE policy for contact-documents storage bucket
CREATE POLICY "Admins can update contact documents"
ON storage.objects
FOR UPDATE
TO authenticated
USING ((bucket_id = 'contact-documents'::text) AND has_role(auth.uid(), 'admin'::app_role))
WITH CHECK ((bucket_id = 'contact-documents'::text) AND has_role(auth.uid(), 'admin'::app_role));