
-- Fix: Restrict public SELECT on admin-videos to prevent file listing
-- Drop the broad policy and replace with one scoped to authenticated users only
DROP POLICY IF EXISTS "Anyone can view admin videos" ON storage.objects;
CREATE POLICY "Authenticated users can view admin videos"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'admin-videos');

-- Fix: Restrict public SELECT on funnel-products to prevent file listing  
DROP POLICY IF EXISTS "Anyone can view funnel product images" ON storage.objects;
CREATE POLICY "Authenticated users can view funnel products"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'funnel-products');
