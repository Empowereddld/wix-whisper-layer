CREATE TABLE public.print_orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 source_order_id text NOT NULL,
 source_system text NOT NULL,
 product_label text NOT NULL,
 mode text NOT NULL DEFAULT 'test' CHECK (mode IN ('test','live')),
 status text NOT NULL DEFAULT 'awaiting_setup' CHECK (status IN ('awaiting_setup','queued','submitting','submitted','needs_review','failed','cancelled')),
 provider_order_id text,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(source_system, source_order_id, mode)
);
GRANT SELECT ON public.print_orders TO authenticated;
GRANT ALL ON public.print_orders TO service_role;
ALTER TABLE public.print_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Administrators read print orders" ON public.print_orders FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX print_orders_created_at_idx ON public.print_orders(created_at DESC);
COMMENT ON TABLE public.print_orders IS 'Mixam fulfillment ledger. Server-only writes; no automatic submission until verified API specification and approved physical product setup.';