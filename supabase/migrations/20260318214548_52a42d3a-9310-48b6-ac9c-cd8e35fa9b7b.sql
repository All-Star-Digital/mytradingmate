
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS user_category text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS category_expires_at timestamptz;
