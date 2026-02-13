
-- Create a table for predefined tickers per category
CREATE TABLE public.category_tickers (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  category text NOT NULL,
  ticker text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(user_id, category, ticker)
);

-- Enable RLS
ALTER TABLE public.category_tickers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own tickers" ON public.category_tickers FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own tickers" ON public.category_tickers FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own tickers" ON public.category_tickers FOR DELETE USING (auth.uid() = user_id);
CREATE POLICY "Users can update own tickers" ON public.category_tickers FOR UPDATE USING (auth.uid() = user_id);
