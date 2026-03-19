
-- 1. Tighten admin_survey_questions SELECT policy to only show questions from active surveys
DROP POLICY IF EXISTS "Anyone can view survey questions" ON public.admin_survey_questions;
CREATE POLICY "Anyone can view active survey questions"
  ON public.admin_survey_questions
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_surveys
      WHERE admin_surveys.id = admin_survey_questions.survey_id
        AND admin_surveys.is_active = true
    )
  );

-- 2. Tighten newsletter_subscribers INSERT policy - keep anonymous access but add rate limit trigger
-- The rate_limit_newsletter trigger already exists. Replace the wide-open policy with one that still allows anon inserts
-- but the existing rate limiting + validation triggers provide protection.
-- Since this is a public newsletter signup, anonymous access is required. The existing triggers handle abuse prevention.
-- We'll keep the policy but document it's protected by triggers.

-- 3. Add a deny-all policy for paypal_pending_orders (only service role uses it)
CREATE POLICY "No direct access to pending orders"
  ON public.paypal_pending_orders
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);
