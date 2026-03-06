
-- Replies table for threaded conversations
CREATE TABLE public.admin_message_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.admin_messages(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL,
  body text NOT NULL DEFAULT '',
  is_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_message_replies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage replies" ON public.admin_message_replies
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can read replies on own messages" ON public.admin_message_replies
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.admin_message_recipients WHERE message_id = admin_message_replies.message_id AND user_id = auth.uid())
    OR sender_id = auth.uid()
  );

CREATE POLICY "Users can reply to own messages" ON public.admin_message_replies
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = sender_id AND is_admin = false AND
    (
      EXISTS (SELECT 1 FROM public.admin_message_recipients WHERE message_id = admin_message_replies.message_id AND user_id = auth.uid())
      OR EXISTS (SELECT 1 FROM public.admin_messages WHERE id = admin_message_replies.message_id AND sender_id = auth.uid())
    )
  );

-- Allow users to send new messages to admin
CREATE POLICY "Users can send messages" ON public.admin_messages
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = sender_id);

-- Allow users to read messages they received
CREATE POLICY "Users can read received messages" ON public.admin_messages
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.admin_message_recipients WHERE message_id = admin_messages.id AND user_id = auth.uid())
  );

-- Auto-route user messages to all admins
CREATE OR REPLACE FUNCTION public.auto_add_admin_recipients()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT has_role(NEW.sender_id, 'admin'::app_role) THEN
    INSERT INTO public.admin_message_recipients (message_id, user_id)
    SELECT NEW.id, ur.user_id FROM public.user_roles ur WHERE ur.role = 'admin';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auto_add_admin_recipients
  AFTER INSERT ON public.admin_messages
  FOR EACH ROW EXECUTE FUNCTION public.auto_add_admin_recipients();

-- Enable realtime for replies
ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_message_replies;
