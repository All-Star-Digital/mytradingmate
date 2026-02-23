
-- Create quote catalogue table for storing all user quotes
CREATE TABLE public.quote_catalogue (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  quote text NOT NULL DEFAULT '',
  color text NOT NULL DEFAULT 'primary',
  locked boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  is_active boolean NOT NULL DEFAULT false
);

-- Enable RLS
ALTER TABLE public.quote_catalogue ENABLE ROW LEVEL SECURITY;

-- RLS policy
CREATE POLICY "Users can manage own quote_catalogue"
  ON public.quote_catalogue
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Add color to user_quotes
ALTER TABLE public.user_quotes ADD COLUMN IF NOT EXISTS color text NOT NULL DEFAULT 'primary';
