
-- Product catalog for funnel offers
CREATE TABLE public.funnel_products (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_by UUID NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  price NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  product_type TEXT NOT NULL DEFAULT 'digital',
  image_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  video_url TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.funnel_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage funnel products"
ON public.funnel_products FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_funnel_products_updated_at
BEFORE UPDATE ON public.funnel_products
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Flow nodes on the canvas
CREATE TABLE public.funnel_flow_nodes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  funnel_id UUID NOT NULL REFERENCES public.funnels(id) ON DELETE CASCADE,
  node_type TEXT NOT NULL DEFAULT 'landing',
  title TEXT NOT NULL DEFAULT '',
  position_x NUMERIC NOT NULL DEFAULT 0,
  position_y NUMERIC NOT NULL DEFAULT 0,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  product_id UUID REFERENCES public.funnel_products(id) ON DELETE SET NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.funnel_flow_nodes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage flow nodes"
ON public.funnel_flow_nodes FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_funnel_flow_nodes_updated_at
BEFORE UPDATE ON public.funnel_flow_nodes
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Edges connecting nodes
CREATE TABLE public.funnel_flow_edges (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  funnel_id UUID NOT NULL REFERENCES public.funnels(id) ON DELETE CASCADE,
  source_node_id UUID NOT NULL REFERENCES public.funnel_flow_nodes(id) ON DELETE CASCADE,
  target_node_id UUID NOT NULL REFERENCES public.funnel_flow_nodes(id) ON DELETE CASCADE,
  edge_type TEXT NOT NULL DEFAULT 'default',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.funnel_flow_edges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage flow edges"
ON public.funnel_flow_edges FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Orders placed through funnels
CREATE TABLE public.funnel_orders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  funnel_id UUID NOT NULL REFERENCES public.funnels(id) ON DELETE CASCADE,
  customer_email TEXT NOT NULL DEFAULT '',
  paypal_payer_id TEXT NOT NULL DEFAULT '',
  total_amount NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'pending',
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.funnel_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view funnel orders"
ON public.funnel_orders FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_funnel_orders_updated_at
BEFORE UPDATE ON public.funnel_orders
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Storage bucket for product images
INSERT INTO storage.buckets (id, name, public) VALUES ('funnel-products', 'funnel-products', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Anyone can view funnel product images"
ON storage.objects FOR SELECT
USING (bucket_id = 'funnel-products');

CREATE POLICY "Admins upload funnel product images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'funnel-products' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins delete funnel product images"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'funnel-products' AND public.has_role(auth.uid(), 'admin'));
