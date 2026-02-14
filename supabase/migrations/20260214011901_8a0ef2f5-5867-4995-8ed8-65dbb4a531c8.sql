ALTER TABLE public.trades ADD COLUMN commission text NOT NULL DEFAULT '0';
ALTER TABLE public.trades ADD COLUMN commission_type text NOT NULL DEFAULT 'dollar';