
CREATE TABLE public.goal_thoughts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  text TEXT NOT NULL,
  added_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  locked BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.goal_thoughts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own thoughts" ON public.goal_thoughts FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own thoughts" ON public.goal_thoughts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own thoughts" ON public.goal_thoughts FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own thoughts" ON public.goal_thoughts FOR DELETE USING (auth.uid() = user_id);
