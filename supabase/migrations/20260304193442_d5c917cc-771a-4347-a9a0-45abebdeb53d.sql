-- Create the new funnel
INSERT INTO public.funnels (id, name, description, icon, status, created_by)
VALUES (
  'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  '7 Day Free Trial',
  'Lead capture funnel for the 7-day free trial offer',
  '🚀',
  'active',
  '55aca9e7-acd4-4719-b4ee-21934b65f26e'
);

-- Move home and sales pages to the new funnel
UPDATE public.funnel_pages
SET funnel_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', sort_order = 0
WHERE id = '8e6b8419-43f3-4e1a-aa2f-f2c96fde8667';

UPDATE public.funnel_pages
SET funnel_id = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', sort_order = 1
WHERE id = 'dd3093e3-277f-4d4e-ab6d-a01a1b8ab270';