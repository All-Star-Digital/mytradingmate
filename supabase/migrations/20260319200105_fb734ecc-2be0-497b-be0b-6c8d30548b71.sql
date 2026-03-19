
CREATE TABLE public.paypal_pending_orders (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  paypal_order_id text NOT NULL UNIQUE,
  user_id uuid NOT NULL,
  tier text NOT NULL,
  billing_cycle text NOT NULL,
  amount numeric NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.paypal_pending_orders ENABLE ROW LEVEL SECURITY;

-- No public access needed - only edge functions with service role key interact with this table
