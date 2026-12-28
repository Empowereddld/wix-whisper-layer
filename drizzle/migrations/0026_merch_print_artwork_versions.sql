ALTER TABLE public.merch_variant_files
  ADD COLUMN product_uid text,
  ADD COLUMN page_count integer,
  ADD COLUMN proof_reference text,
  ADD COLUMN confirmed_by uuid,
  ADD COLUMN confirmed_at timestamptz,
  ADD COLUMN paused_at timestamptz;
REVOKE ALL ON public.merch_variant_files FROM anon, authenticated;

-- An option is only ever print-ready for the exact Gelato product its artwork was checked against.
CREATE FUNCTION public.guard_merch_print_ready() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.product_uid IS DISTINCT FROM OLD.product_uid THEN
    NEW.print_ready := false;
  ELSIF NEW.print_ready AND NOT EXISTS (
    SELECT 1 FROM public.merch_variant_files f
    WHERE f.variant_id = NEW.id AND f.product_uid = NEW.product_uid AND f.confirmed_at IS NOT NULL AND f.paused_at IS NULL
  ) THEN
    RAISE EXCEPTION 'checked print artwork is required';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_merch_print_ready BEFORE INSERT OR UPDATE OF product_uid, print_ready ON public.merch_variants
FOR EACH ROW EXECUTE FUNCTION public.guard_merch_print_ready();

CREATE FUNCTION public.register_merch_artwork(p_variant_id uuid, p_product_uid text, p_files jsonb, p_page_count integer, p_proof_reference text, p_admin_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_admin_id IS NULL OR coalesce(btrim(p_proof_reference), '') = '' OR jsonb_typeof(p_files) IS DISTINCT FROM 'array' OR jsonb_array_length(p_files) = 0 THEN
    RETURN false;
  END IF;
  PERFORM 1 FROM public.merch_variants WHERE id = p_variant_id AND product_uid = p_product_uid AND is_active FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public.merch_variant_files (variant_id, files, product_uid, page_count, proof_reference, confirmed_by, confirmed_at, paused_at, updated_at)
  VALUES (p_variant_id, p_files, p_product_uid, p_page_count, p_proof_reference, p_admin_id, now(), NULL, now())
  ON CONFLICT (variant_id) DO UPDATE SET files = excluded.files, product_uid = excluded.product_uid, page_count = excluded.page_count,
    proof_reference = excluded.proof_reference, confirmed_by = excluded.confirmed_by, confirmed_at = excluded.confirmed_at, paused_at = NULL, updated_at = now();
  UPDATE public.merch_variants SET print_ready = true WHERE id = p_variant_id;
  INSERT INTO public.audit_logs (admin_id, action) VALUES (p_admin_id, 'Merch artwork saved and checkout opened for option ' || p_variant_id || ' (file ' || left(p_files->0->>'sha256', 12) || ')');
  RETURN true;
END $$;

CREATE FUNCTION public.pause_merch_artwork(p_variant_id uuid, p_admin_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.merch_variants SET print_ready = false WHERE id = p_variant_id AND print_ready;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.merch_variant_files SET paused_at = now(), updated_at = now() WHERE variant_id = p_variant_id;
  INSERT INTO public.audit_logs (admin_id, action) VALUES (p_admin_id, 'Merch checkout paused for option ' || p_variant_id);
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.guard_merch_print_ready() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.register_merch_artwork(uuid, text, jsonb, integer, text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pause_merch_artwork(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_merch_artwork(uuid, text, jsonb, integer, text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.pause_merch_artwork(uuid, uuid) TO service_role;