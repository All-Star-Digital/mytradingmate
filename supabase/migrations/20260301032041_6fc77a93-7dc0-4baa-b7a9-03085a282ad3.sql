
-- Create admin submission replies table for threaded chat
CREATE TABLE public.admin_submission_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.contact_admin_submissions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  message text NOT NULL DEFAULT '',
  is_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_submission_replies ENABLE ROW LEVEL SECURITY;

-- Admins can do everything
CREATE POLICY "Admins can manage all replies"
  ON public.admin_submission_replies
  FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

-- Users can read replies on their own submissions
CREATE POLICY "Users can read replies on own submissions"
  ON public.admin_submission_replies
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.contact_admin_submissions
      WHERE id = admin_submission_replies.submission_id
        AND user_id = auth.uid()
    )
  );

-- Users can insert replies on their own submissions
CREATE POLICY "Users can reply to own submissions"
  ON public.admin_submission_replies
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id AND
    EXISTS (
      SELECT 1 FROM public.contact_admin_submissions
      WHERE id = admin_submission_replies.submission_id
        AND user_id = auth.uid()
    )
  );

-- Allow admins to update submission status
CREATE POLICY "Admins can update submission status"
  ON public.contact_admin_submissions
  FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));
