ALTER TABLE public.profiles
ADD COLUMN date_of_birth date,
ADD COLUMN gender text NOT NULL DEFAULT '';