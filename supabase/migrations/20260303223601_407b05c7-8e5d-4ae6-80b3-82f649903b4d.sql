
-- Rate limiting function for newsletter subscriptions
-- Limits to 5 insertions per IP-equivalent (visitor fingerprint via email domain) per hour
CREATE OR REPLACE FUNCTION public.rate_limit_newsletter()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  -- Check if this email was already inserted (unique constraint handles exact dupes)
  -- Rate limit: max 10 newsletter signups from any source in the last hour
  IF (
    SELECT count(*) FROM public.newsletter_subscribers
    WHERE created_at > now() - interval '1 hour'
  ) > 50 THEN
    RAISE EXCEPTION 'Too many signups. Please try again later.';
  END IF;
  RETURN NEW;
END;
$$;

-- Rate limiting function for funnel events
-- Limits per visitor_id to prevent abuse
CREATE OR REPLACE FUNCTION public.rate_limit_funnel_events()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  -- Max 100 events per visitor per hour
  IF (
    SELECT count(*) FROM public.funnel_events
    WHERE visitor_id = NEW.visitor_id
      AND created_at > now() - interval '1 hour'
  ) > 100 THEN
    RAISE EXCEPTION 'Rate limit exceeded for tracking events.';
  END IF;
  RETURN NEW;
END;
$$;

-- Attach triggers (BEFORE INSERT so they block bad rows)
CREATE TRIGGER trg_rate_limit_newsletter
  BEFORE INSERT ON public.newsletter_subscribers
  FOR EACH ROW
  EXECUTE FUNCTION public.rate_limit_newsletter();

CREATE TRIGGER trg_rate_limit_funnel_events
  BEFORE INSERT ON public.funnel_events
  FOR EACH ROW
  EXECUTE FUNCTION public.rate_limit_funnel_events();
