UPDATE funnel_pages 
SET page_content = (page_content::jsonb - 'headline_custom_size')::json
WHERE id = '6e88dae0-9ec6-4c7b-967b-8f82d35d7247';