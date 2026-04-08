
DROP POLICY IF EXISTS "Users can view own or shared avatars" ON storage.objects;

CREATE POLICY "Users can view own or shared avatars"
ON storage.objects FOR SELECT
TO authenticated
USING (
  (bucket_id = 'avatars') AND (
    ((auth.uid())::text = (storage.foldername(name))[1])
    OR (EXISTS (
      SELECT 1 FROM public.account_shares
      WHERE shared_with_email = (auth.jwt() ->> 'email')
        AND status = 'accepted'
        AND (owner_id)::text = (storage.foldername(objects.name))[1]
    ))
  )
);
