
-- Create admin_videos table
CREATE TABLE public.admin_videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  file_path TEXT NOT NULL DEFAULT '',
  file_size BIGINT NOT NULL DEFAULT 0,
  mime_type TEXT NOT NULL DEFAULT 'video/mp4',
  category TEXT NOT NULL DEFAULT 'promo',
  locked BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_videos ENABLE ROW LEVEL SECURITY;

-- Only admins can manage videos
CREATE POLICY "Admins can do everything with videos"
  ON public.admin_videos FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Create storage bucket for admin videos
INSERT INTO storage.buckets (id, name, public) VALUES ('admin-videos', 'admin-videos', true);

-- Storage policies: admin upload/delete, public read
CREATE POLICY "Admins can upload videos"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'admin-videos' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete videos"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'admin-videos' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Anyone can view admin videos"
  ON storage.objects FOR SELECT TO public
  USING (bucket_id = 'admin-videos');

-- Updated_at trigger
CREATE TRIGGER update_admin_videos_updated_at
  BEFORE UPDATE ON public.admin_videos
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
