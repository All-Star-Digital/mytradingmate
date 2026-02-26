
-- 1. Tighten avatars storage: owner + shared collaborators only
DROP POLICY IF EXISTS "Authenticated users can view avatars" ON storage.objects;

CREATE POLICY "Users can view own or shared avatars"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'avatars' AND (
    auth.uid()::text = (storage.foldername(name))[1]
    OR EXISTS (
      SELECT 1 FROM public.account_shares
      WHERE shared_with_email = (auth.jwt() ->> 'email')
        AND status = 'accepted'
        AND owner_id::text = (storage.foldername(name))[1]
    )
  )
);

-- 2. Tighten goal-images storage: owner only
DROP POLICY IF EXISTS "Authenticated users can goal images" ON storage.objects;

CREATE POLICY "Users can view own goal images"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'goal-images' AND auth.uid()::text = (storage.foldername(name))[1]
);

-- 3. Add input validation to notification RPC
CREATE OR REPLACE FUNCTION public.create_shared_account_notification(
  p_user_id uuid,
  p_title text,
  p_message text,
  p_account_id uuid
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  -- Input validation
  IF p_title IS NULL OR length(p_title) > 200 THEN
    RAISE EXCEPTION 'Invalid title';
  END IF;
  IF p_message IS NULL OR length(p_message) > 1000 THEN
    RAISE EXCEPTION 'Invalid message';
  END IF;
  IF p_user_id IS NULL OR p_account_id IS NULL THEN
    RAISE EXCEPTION 'Missing required parameters';
  END IF;

  -- Verify caller has an accepted share relationship on this account
  IF NOT EXISTS (
    SELECT 1 FROM account_shares
    WHERE account_id = p_account_id
      AND status = 'accepted'
      AND (
        shared_with_email = (auth.jwt() ->> 'email')
        OR owner_id = auth.uid()
      )
  ) AND NOT EXISTS (
    SELECT 1 FROM trading_accounts
    WHERE id = p_account_id
      AND user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Not authorized to notify on this account';
  END IF;

  INSERT INTO notifications (user_id, title, message, account_id)
  VALUES (p_user_id, p_title, p_message, p_account_id);
END;
$$;
