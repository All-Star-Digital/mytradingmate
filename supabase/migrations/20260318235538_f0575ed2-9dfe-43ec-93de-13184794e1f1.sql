
-- Add locked column to admin_contacts
ALTER TABLE public.admin_contacts ADD COLUMN IF NOT EXISTS locked BOOLEAN NOT NULL DEFAULT false;

-- Create contact-documents storage bucket
INSERT INTO storage.buckets (id, name, public) VALUES ('contact-documents', 'contact-documents', false)
ON CONFLICT (id) DO NOTHING;

-- RLS for contact-documents bucket: only admins can upload/read
CREATE POLICY "Admins can upload contact documents" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'contact-documents' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can read contact documents" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'contact-documents' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete contact documents" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'contact-documents' AND public.has_role(auth.uid(), 'admin'));
