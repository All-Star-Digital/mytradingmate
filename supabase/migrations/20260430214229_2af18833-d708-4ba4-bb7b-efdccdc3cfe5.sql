-- 1. funnel_events: rate limit anon inserts and validate metadata size
CREATE OR REPLACE FUNCTION public.rate_limit_anon_funnel_events()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  -- Stricter cap for anonymous inserts (no user_id)
  IF NEW.user_id IS NULL THEN
    IF (
      SELECT count(*) FROM public.funnel_events
      WHERE visitor_id = NEW.visitor_id
        AND user_id IS NULL
        AND created_at > now() - interval '10 minutes'
    ) > 30 THEN
      RAISE EXCEPTION 'Rate limit exceeded for anonymous tracking events.';
    END IF;
  END IF;

  -- Cap metadata payload size
  IF NEW.metadata IS NOT NULL AND length(NEW.metadata::text) > 4000 THEN
    RAISE EXCEPTION 'Metadata payload too large';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_rate_limit_anon_funnel_events ON public.funnel_events;
CREATE TRIGGER trg_rate_limit_anon_funnel_events
BEFORE INSERT ON public.funnel_events
FOR EACH ROW EXECUTE FUNCTION public.rate_limit_anon_funnel_events();

-- 2. tier_change_events: add explicit user-scoped SELECT policy
CREATE POLICY "Users can view their own tier change events"
ON public.tier_change_events
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- 3. funnel-products bucket: restrict public SELECT to a 'public/' prefix to prevent broad listing
DROP POLICY IF EXISTS "Public can view funnel product images" ON storage.objects;
CREATE POLICY "Public can view funnel product images"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'funnel-products'
  AND (storage.foldername(name))[1] = 'public'
);

-- 4. Lock down create_shared_account_notification to authenticated only
REVOKE EXECUTE ON FUNCTION public.create_shared_account_notification(uuid, text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_shared_account_notification(uuid, text, text, uuid) TO authenticated;