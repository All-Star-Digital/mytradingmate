
-- Create storage bucket for goal dream images
INSERT INTO storage.buckets (id, name, public) VALUES ('goal-images', 'goal-images', true);

-- Allow authenticated users to upload their own goal images
CREATE POLICY "Users can upload goal images"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'goal-images' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Allow public viewing of goal images
CREATE POLICY "Goal images are publicly accessible"
ON storage.objects FOR SELECT
USING (bucket_id = 'goal-images');

-- Allow users to delete their own goal images
CREATE POLICY "Users can delete own goal images"
ON storage.objects FOR DELETE
USING (bucket_id = 'goal-images' AND auth.uid()::text = (storage.foldername(name))[1]);
