
CREATE TABLE public.admin_ai_tones (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT '🎯',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_ai_tones ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage tones"
ON public.admin_ai_tones FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- Seed default tones
INSERT INTO public.admin_ai_tones (name, icon, sort_order, created_by)
VALUES
  ('Professional', '💼', 0, '00000000-0000-0000-0000-000000000000'),
  ('Friendly', '😊', 1, '00000000-0000-0000-0000-000000000000'),
  ('Urgent', '🔥', 2, '00000000-0000-0000-0000-000000000000'),
  ('Playful', '🎮', 3, '00000000-0000-0000-0000-000000000000'),
  ('Luxury', '✨', 4, '00000000-0000-0000-0000-000000000000');
