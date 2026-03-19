
-- Surveys table
CREATE TABLE public.admin_surveys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  locked BOOLEAN NOT NULL DEFAULT false,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Survey questions table
CREATE TABLE public.admin_survey_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  survey_id UUID NOT NULL REFERENCES public.admin_surveys(id) ON DELETE CASCADE,
  question TEXT NOT NULL DEFAULT '',
  question_type TEXT NOT NULL DEFAULT 'multiple_choice',
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INT NOT NULL DEFAULT 0,
  required BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Survey responses table (for collecting answers)
CREATE TABLE public.admin_survey_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  survey_id UUID NOT NULL REFERENCES public.admin_surveys(id) ON DELETE CASCADE,
  respondent_email TEXT NOT NULL DEFAULT '',
  respondent_user_id UUID,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.admin_surveys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_survey_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_survey_responses ENABLE ROW LEVEL SECURITY;

-- Admin policies for surveys
CREATE POLICY "Admins can manage surveys" ON public.admin_surveys FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can manage survey questions" ON public.admin_survey_questions FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can view survey responses" ON public.admin_survey_responses FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Public can submit responses (for email survey links)
CREATE POLICY "Anyone can submit survey responses" ON public.admin_survey_responses FOR INSERT TO anon, authenticated WITH CHECK (true);

-- Public can read active surveys (for the survey page)
CREATE POLICY "Anyone can view active surveys" ON public.admin_surveys FOR SELECT TO anon, authenticated USING (is_active = true);
CREATE POLICY "Anyone can view survey questions" ON public.admin_survey_questions FOR SELECT TO anon, authenticated USING (true);

-- Updated_at trigger
CREATE TRIGGER set_admin_surveys_updated_at BEFORE UPDATE ON public.admin_surveys FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
