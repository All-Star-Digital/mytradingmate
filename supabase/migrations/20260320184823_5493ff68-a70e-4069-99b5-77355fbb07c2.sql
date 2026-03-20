DROP POLICY IF EXISTS "Anyone can submit survey responses" ON admin_survey_responses;

CREATE POLICY "Anyone can submit survey responses"
ON admin_survey_responses
FOR INSERT
TO anon, authenticated
WITH CHECK (
  (auth.uid() IS NULL AND respondent_email = '' AND respondent_user_id IS NULL)
  OR
  (auth.uid() IS NOT NULL AND respondent_user_id = auth.uid() AND respondent_email = COALESCE(auth.jwt() ->> 'email', ''))
);