
-- Make goal-images bucket private
UPDATE storage.buckets SET public = false WHERE id = 'goal-images';

-- Drop the public access policy
DROP POLICY IF EXISTS "Goal images are publicly accessible" ON storage.objects;

-- Create authenticated-only access policy
CREATE POLICY "Authenticated users can view goal images"
ON storage.objects FOR SELECT
USING (bucket_id = 'goal-images' AND auth.role() = 'authenticated');
