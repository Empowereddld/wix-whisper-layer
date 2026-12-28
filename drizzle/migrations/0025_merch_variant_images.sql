ALTER TABLE public.merch_variants ADD COLUMN IF NOT EXISTS images jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.merch_products ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'merch';
ALTER TABLE public.merch_products ADD CONSTRAINT merch_products_kind_check CHECK (kind IN ('merch','book'));