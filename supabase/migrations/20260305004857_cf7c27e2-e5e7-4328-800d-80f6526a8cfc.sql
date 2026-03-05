
CREATE TABLE public.email_send_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_email text NOT NULL DEFAULT '',
  subject text NOT NULL DEFAULT '',
  sender_type text NOT NULL DEFAULT 'info',
  email_category text NOT NULL DEFAULT 'general',
  status text NOT NULL DEFAULT 'sent',
  resend_id text NOT NULL DEFAULT '',
  error_message text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.email_send_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage email_send_logs"
  ON public.email_send_logs
  FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_email_send_logs_created_at ON public.email_send_logs (created_at DESC);
CREATE INDEX idx_email_send_logs_status ON public.email_send_logs (status);
CREATE INDEX idx_email_send_logs_category ON public.email_send_logs (email_category);
