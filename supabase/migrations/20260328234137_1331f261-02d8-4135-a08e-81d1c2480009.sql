
-- Fix 1: user_roles - Replace broad ALL policy with specific policies to prevent privilege escalation
-- Drop the existing ALL policy that could theoretically be exploited
DROP POLICY IF EXISTS "Admins can manage all roles" ON public.user_roles;

-- Admin SELECT (admins can see all roles)
CREATE POLICY "Admins can read all roles"
ON public.user_roles FOR SELECT TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin INSERT (only admins can assign roles)
CREATE POLICY "Admins can insert roles"
ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Admin UPDATE (only admins can update roles)
CREATE POLICY "Admins can update roles"
ON public.user_roles FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Admin DELETE (only admins can remove roles)
CREATE POLICY "Admins can delete roles"
ON public.user_roles FOR DELETE TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- Fix 2: referral_discovery_sources - Restrict read access to admins only
DROP POLICY IF EXISTS "Authenticated users can read discovery sources" ON public.referral_discovery_sources;
