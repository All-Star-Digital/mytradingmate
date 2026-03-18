UPDATE public.static_pages
SET page_content = jsonb_set(
  jsonb_set(page_content::jsonb, '{primary_cta_link}', '"/go/welcome-setup"'),
  '{bottom_cta_link}', '"/go/welcome-setup"'
)
WHERE id = '4c0970aa-d443-4a21-8f44-dbdf883fe8b2';