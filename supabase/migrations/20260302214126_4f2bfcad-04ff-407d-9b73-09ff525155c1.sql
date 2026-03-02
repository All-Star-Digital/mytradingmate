
-- Add server-side email format and name length validation for newsletter_subscribers
CREATE OR REPLACE FUNCTION public.validate_newsletter_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Validate email format
  IF NEW.email IS NULL OR NEW.email !~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$' THEN
    RAISE EXCEPTION 'Invalid email format';
  END IF;
  -- Enforce email length
  IF length(NEW.email) > 255 THEN
    RAISE EXCEPTION 'Email too long';
  END IF;
  -- Enforce name length
  IF NEW.full_name IS NOT NULL AND length(NEW.full_name) > 100 THEN
    RAISE EXCEPTION 'Name too long';
  END IF;
  -- Trim and lowercase email
  NEW.email := lower(trim(NEW.email));
  -- Trim name
  IF NEW.full_name IS NOT NULL THEN
    NEW.full_name := trim(NEW.full_name);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER validate_newsletter_subscriber_insert
BEFORE INSERT ON public.newsletter_subscribers
FOR EACH ROW
EXECUTE FUNCTION public.validate_newsletter_insert();
