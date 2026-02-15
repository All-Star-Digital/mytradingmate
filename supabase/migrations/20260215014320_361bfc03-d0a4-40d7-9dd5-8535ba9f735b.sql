
CREATE TABLE public.asset_records (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  account_id UUID REFERENCES public.trading_accounts(id),
  asset_type TEXT NOT NULL DEFAULT 'Crypto',
  custom_type_name TEXT NOT NULL DEFAULT '',
  ticker TEXT NOT NULL DEFAULT '',
  token_value TEXT NOT NULL DEFAULT '',
  purchase_price TEXT NOT NULL DEFAULT '',
  purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
  quantity TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL DEFAULT '',
  current_price TEXT NOT NULL DEFAULT '',
  value_date DATE NOT NULL DEFAULT CURRENT_DATE,
  current_value_dollar NUMERIC NOT NULL DEFAULT 0,
  percent_change NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.asset_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own asset_records" ON public.asset_records FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own asset_records" ON public.asset_records FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own asset_records" ON public.asset_records FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own asset_records" ON public.asset_records FOR DELETE USING (auth.uid() = user_id);
