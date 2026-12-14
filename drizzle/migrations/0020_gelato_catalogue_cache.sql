CREATE TABLE public.gelato_products (
  id uuid PRIMARY KEY,
  store_id uuid NOT NULL,
  title text NOT NULL,
  handle text,
  description text,
  status text,
  image_url text,
  thumbnail_url text,
  shop_product_id text,
  tags text[] NOT NULL DEFAULT '{}',
  variant_options jsonb NOT NULL DEFAULT '[]'::jsonb,
  variants jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_ready_to_publish boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  gelato_updated_at timestamptz,
  last_synced_at timestamptz NOT NULL DEFAULT now(),
  removed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.gelato_products FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.gelato_products TO authenticated;
GRANT ALL ON public.gelato_products TO service_role;
ALTER TABLE public.gelato_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view Gelato products" ON public.gelato_products
  FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE TABLE public.gelato_sync_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trigger_source text NOT NULL CHECK (trigger_source IN ('scheduled', 'manual')),
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'succeeded', 'failed')),
  product_count integer,
  removed_count integer,
  error_category text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX gelato_sync_runs_started_at_idx ON public.gelato_sync_runs (started_at DESC);
REVOKE ALL ON public.gelato_sync_runs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.gelato_sync_runs TO authenticated;
GRANT ALL ON public.gelato_sync_runs TO service_role;
ALTER TABLE public.gelato_sync_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view Gelato sync runs" ON public.gelato_sync_runs
  FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));