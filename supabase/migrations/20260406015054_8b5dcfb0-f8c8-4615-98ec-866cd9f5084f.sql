ALTER TABLE public.funnel_flow_nodes ADD COLUMN icon TEXT NOT NULL DEFAULT '📦';
ALTER TABLE public.funnel_flow_nodes ADD COLUMN locked BOOLEAN NOT NULL DEFAULT false;