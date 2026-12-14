
CREATE TABLE public.merch_products (
  id uuid PRIMARY KEY,
  handle text NOT NULL UNIQUE,
  title text NOT NULL,
  description text,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  images jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.merch_variants (
  id uuid PRIMARY KEY,
  product_id uuid NOT NULL REFERENCES public.merch_products(id) ON DELETE CASCADE,
  title text NOT NULL,
  selected_options jsonb NOT NULL DEFAULT '[]'::jsonb,
  product_uid text NOT NULL,
  prices jsonb NOT NULL DEFAULT '{}'::jsonb,
  print_ready boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  legacy_shop_variant_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX merch_variants_product_id_idx ON public.merch_variants (product_id);
CREATE TABLE public.merch_variant_files (
  variant_id uuid PRIMARY KEY REFERENCES public.merch_variants(id) ON DELETE CASCADE,
  files jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.merch_products, public.merch_variants TO anon, authenticated;
GRANT ALL ON public.merch_products, public.merch_variants, public.merch_variant_files TO service_role;
ALTER TABLE public.merch_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merch_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merch_variant_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read active merch products" ON public.merch_products FOR SELECT TO anon, authenticated USING (is_active);
CREATE POLICY "Anyone can read active merch variants" ON public.merch_variants FOR SELECT TO anon, authenticated USING (is_active);

ALTER TABLE public.merch_orders ALTER COLUMN shopify_order_id DROP NOT NULL;
ALTER TABLE public.merch_orders
  ADD COLUMN source text NOT NULL DEFAULT 'shopify',
  ADD COLUMN status text NOT NULL DEFAULT 'recorded',
  ADD COLUMN region text,
  ADD COLUMN shipping_address jsonb,
  ADD COLUMN subtotal_amount integer,
  ADD COLUMN shipping_amount integer,
  ADD COLUMN total_amount integer,
  ADD COLUMN shipment_method_uid text,
  ADD COLUMN stripe_session_id text UNIQUE,
  ADD COLUMN stripe_payment_intent_id text UNIQUE,
  ADD COLUMN paid_at timestamptz,
  ADD COLUMN gelato_order_id text,
  ADD COLUMN gelato_order_type text,
  ADD COLUMN gelato_status text,
  ADD COLUMN tracking jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN gelato_checked_at timestamptz,
  ADD COLUMN failure_category text,
  ADD COLUMN approved_by uuid,
  ADD COLUMN approved_at timestamptz,
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.merch_orders ADD CONSTRAINT merch_orders_status_check
  CHECK (status IN ('recorded','awaiting_payment','paid','awaiting_approval','sent','send_failed','needs_review','cancelled'));
ALTER TABLE public.merch_orders ADD CONSTRAINT merch_orders_source_check CHECK (source IN ('shopify','site'));
CREATE INDEX merch_orders_status_idx ON public.merch_orders (status, created_at DESC);

INSERT INTO public.merch_products (id, handle, title, description, options, images, sort_order)
SELECT gp.id, s.handle, s.title, s.description, s.options, s.images, s.ord
FROM (VALUES
('pause-please-i-m-thinking-kids-t-shirt', 'Kids T-Shirt: Pause please...I’m thinking', 'Some children need extra time to process language, organize their thoughts, and find the words they want to use. This kids T-shirt shares that message in a simple, child-friendly way: Pause please… I’m thinking. Designed for everyday wear, DLD awareness, school events, therapy sessions, and advocacy days, this shirt is a gentle reminder that giving children time can help them show what they know. Size guide XS S M L XL A) Length (cm) 52.1 55.9 59.7 63.5 67.3 B) Width (cm) 81.2 86.4 91.4 96.6 101.6 B) Half Chest (cm) 40.6 43.2 45.7 48.3 50.8 C) Sleeve Length (cm) 33.7 36.3 38.7 41.3 43.8 XS S M L XL A) Length (inches) 20.5 22 23.5 25 26.5 B) Width (inches) 32 34 36 38 40 B) Half Chest (inches) 16 17 18 19 20 C) Sleeve Length (inches) 13.3 14.3 15.2 16.3 17.2', '[{"name": "Color", "values": ["Ash", "White"]}, {"name": "Size", "values": ["S", "M", "L", "XL"]}]'::jsonb, '[{"url": "/merch/kids-tee/1-1200.webp", "alt": null}, {"url": "/merch/kids-tee/2-1200.webp", "alt": null}, {"url": "/merch/kids-tee/3-1200.webp", "alt": null}, {"url": "/merch/kids-tee/4-1200.webp", "alt": null}, {"url": "/merch/kids-tee/5-1200.webp", "alt": null}, {"url": "/merch/kids-tee/6-1200.webp", "alt": null}, {"url": "/merch/kids-tee/7-1200.webp", "alt": null}, {"url": "/merch/kids-tee/8-1200.webp", "alt": null}]'::jsonb, 1),
('my-ideas-are-worth-waiting-for-kids-water-bottle', 'My Ideas Are Worth Waiting For Kids Water Bottle', 'A child-friendly water bottle with a powerful reminder: My ideas are worth waiting for.This 17oz stainless steel water bottle was created for children who may need extra time to process language, organize their thoughts, and share what they know.The design is bright, encouraging, and easy for kids to connect with. It is a gentle reminder that their ideas matter, even when words take a little longer. Perfect for school, therapy sessions, tutoring, camp, sports, and everyday use.Product details: 17oz stainless steel water bottle Double-wall insulation Keeps drinks hot or cold for up to 6 hours Leak-proof cap Lightweight and easy to carry Hand wash only Not dishwasher recommended', '[{"name": "Title", "values": ["Default Title"]}]'::jsonb, '[{"url": "/merch/water-bottle/1-1200.webp", "alt": null}, {"url": "/merch/water-bottle/2-1200.webp", "alt": null}, {"url": "/merch/water-bottle/3-1200.webp", "alt": null}, {"url": "/merch/water-bottle/4-1200.webp", "alt": null}]'::jsonb, 2),
('tote-bag-1-in-14-dld-awareness-tote-bag', 'Tote Bag:  1 in 14 DLD Awareness Tote Bag', 'Start meaningful conversations about DLD wherever you go.This natural canvas tote was created to help raise awareness of Developmental Language Disorder in a simple, everyday way.The design highlights a few important truths about DLD:✓ lifelong ✓ smart ✓ neurodivergent ✓ 7x more common than autismWith the message, “1 in 14. Have you heard of DLD?”, this tote can gently open the door for conversations with other parents, educators, and community members. Perfect for school drop-off, library trips, therapy materials, groceries, books, and everyday errands. Care instructions Wash Machine wash warm (max 40C or 105F), wash garment inside out with similar colors Tumble Dry Low Bleach Only non-chlorine Dry clean Do not dry clean Iron Do not iron', '[{"name": "Title", "values": ["Default Title"]}]'::jsonb, '[{"url": "/merch/tote/1-1200.webp", "alt": null}, {"url": "/merch/tote/2-1200.webp", "alt": null}, {"url": "/merch/tote/3-1200.webp", "alt": null}, {"url": "/merch/tote/4-1200.webp", "alt": null}, {"url": "/merch/tote/5-1200.webp", "alt": null}, {"url": "/merch/tote/6-1200.webp", "alt": null}]'::jsonb, 3)
) AS s(handle, title, description, options, images, ord)
JOIN public.gelato_products gp ON gp.handle = s.handle;

INSERT INTO public.merch_variants (id, product_id, title, selected_options, product_uid, prices, sort_order, legacy_shop_variant_id)
SELECT (v->>'id')::uuid, gp.id, s.title, s.opts, v->>'product_uid', s.prices, s.ord, s.shop_id
FROM (VALUES
('48242073600218', 'Ash / S', '[{"name": "Color", "value": "Ash"}, {"name": "Size", "value": "S"}]'::jsonb, '{"CA": {"amount": 2999, "currency": "CAD"}, "US": {"amount": 2200, "currency": "USD"}, "GB": {"amount": 1700, "currency": "GBP"}, "IE": {"amount": 1995, "currency": "EUR"}, "AU": {"amount": 3300, "currency": "AUD"}, "NZ": {"amount": 3300, "currency": "AUD"}}'::jsonb, 0),
('48242073632986', 'Ash / M', '[{"name": "Color", "value": "Ash"}, {"name": "Size", "value": "M"}]'::jsonb, '{"CA": {"amount": 2999, "currency": "CAD"}, "US": {"amount": 2200, "currency": "USD"}, "GB": {"amount": 1700, "currency": "GBP"}, "IE": {"amount": 1995, "currency": "EUR"}, "AU": {"amount": 3300, "currency": "AUD"}, "NZ": {"amount": 3300, "currency": "AUD"}}'::jsonb, 1),
('48242073665754', 'Ash / L', '[{"name": "Color", "value": "Ash"}, {"name": "Size", "value": "L"}]'::jsonb, '{"CA": {"amount": 2999, "currency": "CAD"}, "US": {"amount": 2200, "currency": "USD"}, "GB": {"amount": 1700, "currency": "GBP"}, "IE": {"amount": 1995, "currency": "EUR"}, "AU": {"amount": 3300, "currency": "AUD"}, "NZ": {"amount": 3300, "currency": "AUD"}}'::jsonb, 2),
('48242073698522', 'Ash / XL', '[{"name": "Color", "value": "Ash"}, {"name": "Size", "value": "XL"}]'::jsonb, '{"CA": {"amount": 2999, "currency": "CAD"}, "US": {"amount": 2200, "currency": "USD"}, "GB": {"amount": 1700, "currency": "GBP"}, "IE": {"amount": 1995, "currency": "EUR"}, "AU": {"amount": 3300, "currency": "AUD"}, "NZ": {"amount": 3300, "currency": "AUD"}}'::jsonb, 3),
('48242073731290', 'White / S', '[{"name": "Color", "value": "White"}, {"name": "Size", "value": "S"}]'::jsonb, '{"CA": {"amount": 2999, "currency": "CAD"}, "US": {"amount": 2200, "currency": "USD"}, "GB": {"amount": 1700, "currency": "GBP"}, "IE": {"amount": 1995, "currency": "EUR"}, "AU": {"amount": 3300, "currency": "AUD"}, "NZ": {"amount": 3300, "currency": "AUD"}}'::jsonb, 4),
('48242073764058', 'White / M', '[{"name": "Color", "value": "White"}, {"name": "Size", "value": "M"}]'::jsonb, '{"CA": {"amount": 2999, "currency": "CAD"}, "US": {"amount": 2200, "currency": "USD"}, "GB": {"amount": 1700, "currency": "GBP"}, "IE": {"amount": 1995, "currency": "EUR"}, "AU": {"amount": 3300, "currency": "AUD"}, "NZ": {"amount": 3300, "currency": "AUD"}}'::jsonb, 5),
('48242073796826', 'White / L', '[{"name": "Color", "value": "White"}, {"name": "Size", "value": "L"}]'::jsonb, '{"CA": {"amount": 2999, "currency": "CAD"}, "US": {"amount": 2200, "currency": "USD"}, "GB": {"amount": 1700, "currency": "GBP"}, "IE": {"amount": 1995, "currency": "EUR"}, "AU": {"amount": 3300, "currency": "AUD"}, "NZ": {"amount": 3300, "currency": "AUD"}}'::jsonb, 6),
('48242073829594', 'White / XL', '[{"name": "Color", "value": "White"}, {"name": "Size", "value": "XL"}]'::jsonb, '{"CA": {"amount": 2999, "currency": "CAD"}, "US": {"amount": 2200, "currency": "USD"}, "GB": {"amount": 1700, "currency": "GBP"}, "IE": {"amount": 1995, "currency": "EUR"}, "AU": {"amount": 3300, "currency": "AUD"}, "NZ": {"amount": 3300, "currency": "AUD"}}'::jsonb, 7),
('48251631599834', 'Default Title', '[{"name": "Title", "value": "Default Title"}]'::jsonb, '{"CA": {"amount": 3299, "currency": "CAD"}, "US": {"amount": 2400, "currency": "USD"}, "GB": {"amount": 1900, "currency": "GBP"}, "IE": {"amount": 2195, "currency": "EUR"}, "AU": {"amount": 3600, "currency": "AUD"}, "NZ": {"amount": 3600, "currency": "AUD"}}'::jsonb, 0),
('48268804423898', 'Default Title', '[{"name": "Title", "value": "Default Title"}]'::jsonb, '{"CA": {"amount": 2599, "currency": "CAD"}, "US": {"amount": 1900, "currency": "USD"}, "GB": {"amount": 1500, "currency": "GBP"}, "IE": {"amount": 1795, "currency": "EUR"}, "AU": {"amount": 2900, "currency": "AUD"}, "NZ": {"amount": 2900, "currency": "AUD"}}'::jsonb, 0)
) AS s(shop_id, title, opts, prices, ord)
JOIN public.gelato_products gp ON true
CROSS JOIN LATERAL jsonb_array_elements(gp.variants) v
WHERE v->>'shop_variant_id' = s.shop_id;
