
CREATE TABLE public.trade_take_profits (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  trade_id uuid NOT NULL,
  user_id uuid NOT NULL,
  tp_number integer NOT NULL DEFAULT 1,
  target_value text NOT NULL DEFAULT '',
  target_type text NOT NULL DEFAULT 'percent',
  capital_amount text NOT NULL DEFAULT '',
  capital_type text NOT NULL DEFAULT 'percent',
  exit_price text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Open',
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.trade_take_profits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own trade_take_profits"
  ON public.trade_take_profits
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
