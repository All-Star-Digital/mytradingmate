
-- Budget people table
CREATE TABLE public.budget_people (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  relationship TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.budget_people ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own budget_people"
  ON public.budget_people
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Add person_id to bank accounts and recurring incomes
ALTER TABLE public.budget_bank_accounts ADD COLUMN person_id UUID REFERENCES public.budget_people(id) ON DELETE SET NULL;
ALTER TABLE public.budget_recurring_incomes ADD COLUMN person_id TEXT DEFAULT '';

-- Add budget tab order to user settings
ALTER TABLE public.budget_user_settings ADD COLUMN budget_tab_order JSONB DEFAULT '["budget-setup","budget-budget","budget-subscriptions","budget-goals","budget-debt","budget-addtx","budget-dashboard"]'::jsonb;
