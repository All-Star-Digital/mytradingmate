-- Add event_type whitelist and ensure trigger is attached
CREATE OR REPLACE FUNCTION public.validate_funnel_event_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = 'public'
AS $function$
DECLARE
  allowed_types text[] := ARRAY[
    'page_view', 'hero_cta_click', 'pricing_view', 'feature_expand',
    'trial_form_start', 'trial_signup_complete', 'newsletter_signup',
    'login_after_trial', 'subscription_started', 'trial_expired_no_sub'
  ];
BEGIN
  -- Validate event_type against whitelist
  IF NEW.event_type IS NULL OR NEW.event_type = '' OR length(NEW.event_type) > 50 THEN
    RAISE EXCEPTION 'Invalid event type';
  END IF;
  IF NOT (trim(NEW.event_type) = ANY(allowed_types)) THEN
    RAISE EXCEPTION 'Unrecognized event type';
  END IF;
  -- Validate session_id length
  IF length(NEW.session_id) > 100 THEN
    RAISE EXCEPTION 'Session ID too long';
  END IF;
  -- Validate visitor_id length
  IF length(NEW.visitor_id) > 100 THEN
    RAISE EXCEPTION 'Visitor ID too long';
  END IF;
  -- Enforce max lengths on UTM params
  IF length(NEW.utm_source) > 200 OR length(NEW.utm_medium) > 200 OR length(NEW.utm_campaign) > 200 OR length(NEW.utm_content) > 200 OR length(NEW.utm_term) > 200 THEN
    RAISE EXCEPTION 'UTM parameter too long';
  END IF;
  -- Enforce page_url length
  IF length(NEW.page_url) > 500 THEN
    RAISE EXCEPTION 'Page URL too long';
  END IF;
  -- Enforce referrer length
  IF length(NEW.referrer) > 500 THEN
    RAISE EXCEPTION 'Referrer too long';
  END IF;
  -- Trim strings
  NEW.event_type := trim(NEW.event_type);
  NEW.utm_source := trim(NEW.utm_source);
  NEW.utm_medium := trim(NEW.utm_medium);
  NEW.utm_campaign := trim(NEW.utm_campaign);
  RETURN NEW;
END;
$function$;

-- Ensure trigger is attached (drop first to avoid duplicates)
DROP TRIGGER IF EXISTS validate_funnel_event ON public.funnel_events;
CREATE TRIGGER validate_funnel_event
  BEFORE INSERT ON public.funnel_events
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_funnel_event_insert();