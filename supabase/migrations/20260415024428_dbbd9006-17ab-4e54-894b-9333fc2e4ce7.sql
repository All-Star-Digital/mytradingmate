-- Replace broad SELECT policy on admin-videos with admin-only
DROP POLICY IF EXISTS "Authenticated users can view admin videos" ON storage.objects;
CREATE POLICY "Only admins can list admin videos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'admin-videos' AND has_role(auth.uid(), 'admin'::app_role));

-- Replace broad SELECT policy on funnel-products with admin-only
DROP POLICY IF EXISTS "Authenticated users can view funnel products" ON storage.objects;
CREATE POLICY "Only admins can list funnel products"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'funnel-products' AND has_role(auth.uid(), 'admin'::app_role));