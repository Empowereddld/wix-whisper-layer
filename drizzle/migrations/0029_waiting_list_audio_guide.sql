-- Draft only. Keep both switches off until payment configuration and approval.
-- This collection uses the server allowlist in generate-download-url, never
-- resources.file_url or a single-file resource_private_files row.
INSERT INTO public.resources (
  id, title, resource_type, description, roles, settings, age_ranges, languages,
  is_published, is_private, file_url
) VALUES (
  '1e2b966c-72d1-46ad-ae40-e64c6790d151',
  'While You’re on a Waiting List',
  'guide',
  'A parent audio guide for families of children ages 6 to 12 waiting for a speech and language assessment. Includes ten episodes, the full guide and a printable workbook.',
  ARRAY['parent'], ARRAY['Home'], ARRAY['5-7','8-10','11-13'], ARRAY['English'],
  false, true, NULL
) ON CONFLICT (id) DO NOTHING;

-- Price is stored in cents. No automatic Stripe price creation for this guide.
INSERT INTO public.products (resource_id, price, currency, is_active, stripe_price_id)
VALUES ('1e2b966c-72d1-46ad-ae40-e64c6790d151', 1599, 'USD', false, NULL) ON CONFLICT (resource_id) DO NOTHING;
