-- The profiles table already has an UPDATE policy based on the RLS policies shown.
-- But the security scan says it's missing. Let's verify by creating it if not exists.
-- Since we can't use IF NOT EXISTS for policies, we'll use DO block.
DO $$
BEGIN
  -- Check if the policy already exists
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'profiles' 
    AND policyname = 'Users can update own profile'
    AND cmd = 'UPDATE'
  ) THEN
    EXECUTE 'CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)';
  END IF;
END $$;