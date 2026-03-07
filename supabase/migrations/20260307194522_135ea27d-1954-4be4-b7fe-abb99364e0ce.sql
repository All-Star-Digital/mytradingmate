-- Fix 1: Remove overly broad SELECT policy on referral_codes
-- Users don't need to read referral_codes directly; admins already have ALL access
DROP POLICY IF EXISTS "Users can read active referral codes" ON public.referral_codes;

-- Fix 2: Remove the permissive public SELECT policy on drip_messages
-- Service role already bypasses RLS, so this policy is unnecessary and exposes templates
DROP POLICY IF EXISTS "Service role can read drip_messages" ON public.drip_messages;