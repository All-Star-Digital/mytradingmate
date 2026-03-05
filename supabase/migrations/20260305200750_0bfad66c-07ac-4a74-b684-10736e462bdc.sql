
-- Create user activity events table
CREATE TABLE public.user_activity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  event_type text NOT NULL DEFAULT 'page_view',
  section text NOT NULL DEFAULT '',
  element text NOT NULL DEFAULT '',
  page_url text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Index for fast per-user queries
CREATE INDEX idx_user_activity_user_id ON public.user_activity_events(user_id, created_at DESC);
-- Index for aggregate section analytics
CREATE INDEX idx_user_activity_section ON public.user_activity_events(section, created_at DESC);
-- Index for event type filtering
CREATE INDEX idx_user_activity_event_type ON public.user_activity_events(event_type);

-- Enable RLS
ALTER TABLE public.user_activity_events ENABLE ROW LEVEL SECURITY;

-- Users can insert their own activity
CREATE POLICY "Users can insert own activity"
  ON public.user_activity_events
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can read their own activity (optional for user-facing features later)
CREATE POLICY "Users can read own activity"
  ON public.user_activity_events
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Admins can read all activity
CREATE POLICY "Admins can read all activity"
  ON public.user_activity_events
  FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Rate limit trigger: max 200 events per user per hour
CREATE OR REPLACE FUNCTION public.rate_limit_activity_events()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path TO 'public'
AS $$
BEGIN
  IF (
    SELECT count(*) FROM public.user_activity_events
    WHERE user_id = NEW.user_id
      AND created_at > now() - interval '1 hour'
  ) > 200 THEN
    RAISE EXCEPTION 'Rate limit exceeded for activity tracking.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER rate_limit_activity_events_trigger
  BEFORE INSERT ON public.user_activity_events
  FOR EACH ROW
  EXECUTE FUNCTION public.rate_limit_activity_events();

-- Auto-cleanup: validation trigger to enforce length constraints
CREATE OR REPLACE FUNCTION public.validate_activity_event()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path TO 'public'
AS $$
BEGIN
  IF length(NEW.event_type) > 50 THEN RAISE EXCEPTION 'Event type too long'; END IF;
  IF length(NEW.section) > 100 THEN RAISE EXCEPTION 'Section too long'; END IF;
  IF length(NEW.element) > 200 THEN RAISE EXCEPTION 'Element too long'; END IF;
  IF length(NEW.page_url) > 500 THEN RAISE EXCEPTION 'Page URL too long'; END IF;
  NEW.event_type := trim(NEW.event_type);
  NEW.section := trim(NEW.section);
  NEW.element := trim(NEW.element);
  RETURN NEW;
END;
$$;

CREATE TRIGGER validate_activity_event_trigger
  BEFORE INSERT ON public.user_activity_events
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_activity_event();
