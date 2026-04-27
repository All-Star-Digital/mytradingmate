-- Fix 1: Lock down realtime.messages to prevent unauthorized broadcast/presence subscriptions
-- postgres_changes still works because it runs through the database replication slot, not this table.
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Deny all realtime broadcast and presence" ON realtime.messages;
CREATE POLICY "Deny all realtime broadcast and presence"
ON realtime.messages
FOR ALL
TO authenticated, anon
USING (false)
WITH CHECK (false);

-- Fix 2: Harden funnel_orders with explicit restrictive policies for non-admin INSERT/UPDATE/DELETE
-- Currently only an admin SELECT exists; add explicit policies so future permissive policies cannot accidentally expose data.
DROP POLICY IF EXISTS "Block non-admin inserts on funnel_orders" ON public.funnel_orders;
CREATE POLICY "Block non-admin inserts on funnel_orders"
ON public.funnel_orders
AS RESTRICTIVE
FOR INSERT
TO authenticated, anon
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Block non-admin updates on funnel_orders" ON public.funnel_orders;
CREATE POLICY "Block non-admin updates on funnel_orders"
ON public.funnel_orders
AS RESTRICTIVE
FOR UPDATE
TO authenticated, anon
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Block non-admin deletes on funnel_orders" ON public.funnel_orders;
CREATE POLICY "Block non-admin deletes on funnel_orders"
ON public.funnel_orders
AS RESTRICTIVE
FOR DELETE
TO authenticated, anon
USING (has_role(auth.uid(), 'admin'::app_role));

-- Restrictive SELECT guard so that even if someone adds another permissive SELECT policy,
-- only admins (or service_role bypass) can read customer emails/payment data.
DROP POLICY IF EXISTS "Restrict funnel_orders reads to admins" ON public.funnel_orders;
CREATE POLICY "Restrict funnel_orders reads to admins"
ON public.funnel_orders
AS RESTRICTIVE
FOR SELECT
TO authenticated, anon
USING (has_role(auth.uid(), 'admin'::app_role));