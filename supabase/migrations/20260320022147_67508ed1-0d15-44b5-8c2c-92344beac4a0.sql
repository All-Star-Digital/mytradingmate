CREATE TABLE public.campaign_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  campaign_id uuid NOT NULL REFERENCES public.admin_campaigns(id) ON DELETE CASCADE,
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  last_step_sent int NOT NULL DEFAULT 0,
  last_email_sent_at timestamptz,
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, campaign_id)
);

ALTER TABLE public.campaign_enrollments ENABLE ROW LEVEL SECURITY;

-- Only service role / admin can manage enrollments
CREATE POLICY "Service role full access on campaign_enrollments"
  ON public.campaign_enrollments
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can view own enrollments"
  ON public.campaign_enrollments
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE INDEX idx_campaign_enrollments_active 
  ON public.campaign_enrollments(completed, campaign_id) 
  WHERE completed = false;