-- Rate-limit anonymous survey responses to prevent abuse
CREATE OR REPLACE FUNCTION public.rate_limit_anon_survey_responses()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  -- Only enforce on anonymous submissions
  IF NEW.respondent_user_id IS NULL THEN
    -- Cap: 5 anonymous responses per survey in any 10-minute window
    IF (
      SELECT count(*) FROM public.admin_survey_responses
      WHERE survey_id = NEW.survey_id
        AND respondent_user_id IS NULL
        AND created_at > now() - interval '10 minutes'
    ) > 50 THEN
      RAISE EXCEPTION 'Too many submissions. Please try again later.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_rate_limit_anon_survey_responses ON public.admin_survey_responses;
CREATE TRIGGER trg_rate_limit_anon_survey_responses
BEFORE INSERT ON public.admin_survey_responses
FOR EACH ROW
EXECUTE FUNCTION public.rate_limit_anon_survey_responses();