
-- 1. email_send_logs: defense-in-depth RESTRICTIVE policy (admin-only)
CREATE POLICY "Restrict email_send_logs to admins only"
  ON public.email_send_logs
  AS RESTRICTIVE
  FOR ALL
  TO authenticated, anon
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- 2. funnel-products bucket: allow public reads (bucket is public anyway)
CREATE POLICY "Public can view funnel product images"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'funnel-products');

-- 3. Revoke EXECUTE on internal SECURITY DEFINER functions from anon/authenticated.
-- These are trigger functions or queue helpers that should only run internally / via service_role.
REVOKE EXECUTE ON FUNCTION public.auto_add_admin_recipients() FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_role() FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.validate_role_insert() FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.delete_email(text, bigint) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.find_user_by_email(text) FROM anon, PUBLIC;
-- find_user_by_email keeps authenticated EXECUTE (it has internal admin check) -- actually revoke from anon only, keep authenticated since admins call it
REVOKE EXECUTE ON FUNCTION public.create_shared_account_notification(uuid, text, text, uuid) FROM anon, PUBLIC;
-- create_shared_account_notification needs auth (has internal auth.uid check) — keep authenticated
