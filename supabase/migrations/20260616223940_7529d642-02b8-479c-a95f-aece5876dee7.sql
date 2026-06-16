-- tier_change_events: a RESTRICTIVE-only policy locks the table for everyone
-- (a PERMISSIVE policy is required to actually grant access). Replace it with a
-- PERMISSIVE admin-only policy so admins can read/manage, and no one else can.
DROP POLICY IF EXISTS "Admins can manage tier_change_events" ON public.tier_change_events;

CREATE POLICY "Admins can manage tier_change_events"
ON public.tier_change_events
AS PERMISSIVE
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));