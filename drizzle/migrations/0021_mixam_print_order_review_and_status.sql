ALTER TABLE public.print_orders
  ADD COLUMN universal_key text,
  ADD COLUMN sub_product_id integer NOT NULL DEFAULT 0,
  ADD COLUMN copies integer CHECK (copies IS NULL OR (copies BETWEEN 1 AND 10000)),
  ADD COLUMN artwork jsonb,
  ADD COLUMN delivery_address jsonb,
  ADD COLUMN created_by uuid,
  ADD COLUMN reviewed_by uuid,
  ADD COLUMN submitted_at timestamptz,
  ADD COLUMN provider_order_number text,
  ADD COLUMN provider_status text,
  ADD COLUMN provider_status_reason text,
  ADD COLUMN provider_issues jsonb,
  ADD COLUMN tracking jsonb,
  ADD COLUMN provider_checked_at timestamptz,
  ADD COLUMN callback_key_hash text,
  ADD COLUMN failure_category text;

ALTER TABLE public.print_orders DROP CONSTRAINT print_orders_status_check;
ALTER TABLE public.print_orders ADD CONSTRAINT print_orders_status_check
  CHECK (status IN ('awaiting_setup','awaiting_review','queued','submitting','submitted','needs_review','failed','cancelled'));

COMMENT ON TABLE public.print_orders IS 'Mixam fulfillment ledger. Server-only writes. Orders are prepared as awaiting_review and sent to Mixam only after an administrator approves them.';
COMMENT ON COLUMN public.print_orders.callback_key_hash IS 'SHA-256 of the per-order status notification key; the key itself is never stored.';