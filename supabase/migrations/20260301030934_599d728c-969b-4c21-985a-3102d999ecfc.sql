
-- Contact admin submissions table
CREATE TABLE public.contact_admin_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  category text NOT NULL DEFAULT 'other',
  priority text NOT NULL DEFAULT 'normal',
  subject text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  menu_section text NOT NULL DEFAULT '',
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  location_country text NOT NULL DEFAULT '',
  location_state text NOT NULL DEFAULT '',
  company text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  attachment_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.contact_admin_submissions ENABLE ROW LEVEL SECURITY;

-- Users can insert their own submissions
CREATE POLICY "Users can insert own submissions"
ON public.contact_admin_submissions FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Users can read own submissions
CREATE POLICY "Users can read own submissions"
ON public.contact_admin_submissions FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Admins can manage all submissions
CREATE POLICY "Admins can manage all submissions"
ON public.contact_admin_submissions FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Storage bucket for contact screenshots
INSERT INTO storage.buckets (id, name, public) VALUES ('contact-screenshots', 'contact-screenshots', false);

-- Storage RLS: users can upload to their own folder
CREATE POLICY "Users can upload contact screenshots"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'contact-screenshots' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Users can read their own screenshots
CREATE POLICY "Users can read own contact screenshots"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'contact-screenshots' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Admins can read all contact screenshots
CREATE POLICY "Admins can read all contact screenshots"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'contact-screenshots' AND public.has_role(auth.uid(), 'admin'));
