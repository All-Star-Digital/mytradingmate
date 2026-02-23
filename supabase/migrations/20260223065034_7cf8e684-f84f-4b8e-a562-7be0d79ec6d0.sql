CREATE TABLE public.user_quotes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  quote TEXT NOT NULL DEFAULT '',
  use_custom_quote BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

ALTER TABLE public.user_quotes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own quotes" ON public.user_quotes
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
