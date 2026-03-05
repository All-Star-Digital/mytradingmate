ALTER TABLE public.health_supplements 
ADD COLUMN started_date date DEFAULT NULL,
ALTER COLUMN time_of_day SET DEFAULT 'morning',
ALTER COLUMN time_of_day TYPE text;