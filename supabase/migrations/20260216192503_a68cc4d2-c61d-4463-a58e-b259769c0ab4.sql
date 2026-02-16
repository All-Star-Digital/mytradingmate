
-- Fix 1: Add shared account access policies for asset_records
CREATE POLICY "Shared users can view shared asset_records"
ON public.asset_records FOR SELECT
USING (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = asset_records.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
));

CREATE POLICY "Shared editors can insert asset_records"
ON public.asset_records FOR INSERT
WITH CHECK (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = asset_records.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
    AND account_shares.permission = 'edit'
));

CREATE POLICY "Shared editors can update asset_records"
ON public.asset_records FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = asset_records.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
    AND account_shares.permission = 'edit'
));

CREATE POLICY "Shared editors can delete asset_records"
ON public.asset_records FOR DELETE
USING (EXISTS (
  SELECT 1 FROM account_shares
  WHERE account_shares.account_id = asset_records.account_id
    AND account_shares.shared_with_email = (auth.jwt() ->> 'email')
    AND account_shares.status = 'accepted'
    AND account_shares.permission = 'edit'
));

-- Fix 2: Replace overly permissive notifications INSERT policy
DROP POLICY "Authenticated users can create notifications" ON public.notifications;

-- Only allow users to create notifications for themselves
CREATE POLICY "Users can create own notifications"
ON public.notifications FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Create a secure function for cross-user notifications on shared accounts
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
