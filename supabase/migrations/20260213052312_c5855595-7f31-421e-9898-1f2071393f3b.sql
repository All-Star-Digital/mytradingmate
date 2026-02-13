CREATE POLICY "Users can update own adjustments"
ON public.capital_adjustments
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);