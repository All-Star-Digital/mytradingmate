
-- Create account_shares table for sharing accounts between users
CREATE TABLE public.account_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid REFERENCES public.trading_accounts(id) ON DELETE CASCADE NOT NULL,
  owner_id uuid NOT NULL,
  shared_with_email text NOT NULL,
  shared_with_user_id uuid,
  permission text NOT NULL DEFAULT 'view' CHECK (permission IN ('view', 'edit')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.account_shares ENABLE ROW LEVEL SECURITY;

-- Owner can do everything with their shares
CREATE POLICY "Owners can manage their shares"
  ON public.account_shares FOR ALL
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

-- Shared users can see shares for them
CREATE POLICY "Shared users can view their shares"
  ON public.account_shares FOR SELECT
  USING (auth.uid() = shared_with_user_id);

-- Shared users can update status (accept/decline)
CREATE POLICY "Shared users can update share status"
  ON public.account_shares FOR UPDATE
  USING (auth.uid() = shared_with_user_id)
  WITH CHECK (auth.uid() = shared_with_user_id);

-- Update trading_accounts RLS: allow shared users to SELECT
CREATE POLICY "Shared users can view shared accounts"
  ON public.trading_accounts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.account_shares
      WHERE account_shares.account_id = trading_accounts.id
        AND account_shares.shared_with_user_id = auth.uid()
        AND account_shares.status = 'accepted'
    )
  );

-- Update trades RLS: shared users can SELECT
CREATE POLICY "Shared users can view shared trades"
  ON public.trades FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.account_shares
      WHERE account_shares.account_id = trades.account_id
        AND account_shares.shared_with_user_id = auth.uid()
        AND account_shares.status = 'accepted'
    )
  );

-- Shared users with edit permission can INSERT trades
CREATE POLICY "Shared editors can insert trades"
  ON public.trades FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.account_shares
      WHERE account_shares.account_id = trades.account_id
        AND account_shares.shared_with_user_id = auth.uid()
        AND account_shares.status = 'accepted'
        AND account_shares.permission = 'edit'
    )
  );

-- Shared users with edit permission can UPDATE trades
CREATE POLICY "Shared editors can update trades"
  ON public.trades FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.account_shares
      WHERE account_shares.account_id = trades.account_id
        AND account_shares.shared_with_user_id = auth.uid()
        AND account_shares.status = 'accepted'
        AND account_shares.permission = 'edit'
    )
  );

-- Shared users can view capital adjustments
CREATE POLICY "Shared users can view shared adjustments"
  ON public.capital_adjustments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.account_shares
      WHERE account_shares.account_id = capital_adjustments.account_id
        AND account_shares.shared_with_user_id = auth.uid()
        AND account_shares.status = 'accepted'
    )
  );

-- Shared editors can insert capital adjustments
CREATE POLICY "Shared editors can insert adjustments"
  ON public.capital_adjustments FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.account_shares
      WHERE account_shares.account_id = capital_adjustments.account_id
        AND account_shares.shared_with_user_id = auth.uid()
        AND account_shares.status = 'accepted'
        AND account_shares.permission = 'edit'
    )
  );

-- Enable realtime on trades for live updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.trades;
ALTER PUBLICATION supabase_realtime ADD TABLE public.capital_adjustments;
