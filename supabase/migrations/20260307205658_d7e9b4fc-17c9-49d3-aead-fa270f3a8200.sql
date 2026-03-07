
-- Create health_medications table (mirrors health_supplements structure)
CREATE TABLE public.health_medications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  brand TEXT NOT NULL DEFAULT '',
  dose TEXT NOT NULL DEFAULT '',
  dose_unit TEXT NOT NULL DEFAULT 'mg',
  quantity TEXT NOT NULL DEFAULT '',
  frequency TEXT NOT NULL DEFAULT 'daily',
  time_of_day TEXT NOT NULL DEFAULT 'morning',
  notes TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  started_date TEXT,
  locked BOOLEAN NOT NULL DEFAULT true,
  product_size TEXT NOT NULL DEFAULT '',
  serves_per_product INTEGER,
  cost NUMERIC NOT NULL DEFAULT 0,
  cost_currency TEXT NOT NULL DEFAULT 'USD',
  serves_per_day INTEGER,
  website TEXT NOT NULL DEFAULT '',
  in_stock INTEGER NOT NULL DEFAULT 0,
  alarm_enabled BOOLEAN NOT NULL DEFAULT false,
  alarm_time TEXT NOT NULL DEFAULT '08:00',
  alarm_days JSONB NOT NULL DEFAULT '["mon","tue","wed","thu","fri","sat","sun"]'::jsonb,
  dose_tracking_enabled BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create medication_dose_logs table
CREATE TABLE public.medication_dose_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  medication_id UUID REFERENCES public.health_medications(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  dose_number INTEGER NOT NULL DEFAULT 1,
  date TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.health_medications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medication_dose_logs ENABLE ROW LEVEL SECURITY;

-- RLS policies for health_medications
CREATE POLICY "Users can view their own medications" ON public.health_medications FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own medications" ON public.health_medications FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own medications" ON public.health_medications FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own medications" ON public.health_medications FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- RLS policies for medication_dose_logs
CREATE POLICY "Users can view their own medication dose logs" ON public.medication_dose_logs FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own medication dose logs" ON public.medication_dose_logs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own medication dose logs" ON public.medication_dose_logs FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own medication dose logs" ON public.medication_dose_logs FOR DELETE TO authenticated USING (auth.uid() = user_id);
