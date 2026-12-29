ALTER TABLE public.merch_variant_files ADD COLUMN design_id uuid UNIQUE;
-- An option prints either from stored files or from one saved Gelato design, never both and never neither.
ALTER TABLE public.merch_variant_files ADD CONSTRAINT merch_variant_files_one_source CHECK ((design_id IS NULL) = (jsonb_array_length(files) > 0));
COMMENT ON COLUMN public.merch_variant_files.design_id IS 'Private Gelato design used as the artwork instead of files. Set only by register_merch_design.';

-- Unchanged except that saving checked files removes an earlier design link.
CREATE OR REPLACE FUNCTION public.register_merch_artwork(p_variant_id uuid, p_product_uid text, p_files jsonb, p_page_count integer, p_proof_reference text, p_admin_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_admin_id IS NULL OR coalesce(btrim(p_proof_reference), '') = '' OR jsonb_typeof(p_files) IS DISTINCT FROM 'array' OR jsonb_array_length(p_files) = 0 THEN
    RETURN false;
  END IF;
  PERFORM 1 FROM public.merch_variants WHERE id = p_variant_id AND product_uid = p_product_uid AND is_active FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public.merch_variant_files (variant_id, files, product_uid, page_count, proof_reference, confirmed_by, confirmed_at, paused_at, updated_at)
  VALUES (p_variant_id, p_files, p_product_uid, p_page_count, p_proof_reference, p_admin_id, now(), NULL, now())
  ON CONFLICT (variant_id) DO UPDATE SET files = excluded.files, design_id = NULL, product_uid = excluded.product_uid, page_count = excluded.page_count,
    proof_reference = excluded.proof_reference, confirmed_by = excluded.confirmed_by, confirmed_at = excluded.confirmed_at, paused_at = NULL, updated_at = now();
  UPDATE public.merch_variants SET print_ready = true WHERE id = p_variant_id;
  INSERT INTO public.audit_logs (admin_id, action) VALUES (p_admin_id, 'Merch artwork saved and checkout opened for option ' || p_variant_id || ' (file ' || left(p_files->0->>'sha256', 12) || ')');
  RETURN true;
END $$;

CREATE FUNCTION public.register_merch_design(p_variant_id uuid, p_product_uid text, p_design_id uuid, p_page_count integer, p_proof_reference text, p_admin_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_design_id IS NULL OR coalesce(btrim(p_proof_reference), '') = '' OR p_admin_id IS NULL
    OR NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p_admin_id AND r.role = 'admin') THEN
    RETURN false;
  END IF;
  -- Books need Gelato's own inner page count; nothing else may carry one.
  IF p_product_uid LIKE 'photobooks-%' THEN
    IF p_page_count IS NULL OR p_page_count NOT BETWEEN 28 AND 200 OR p_page_count % 2 <> 0 THEN RETURN false; END IF;
  ELSIF p_page_count IS NOT NULL THEN RETURN false;
  END IF;
  -- An open option must be paused first, so live artwork can never be swapped. Arabic and Persian stay on hold.
  PERFORM 1 FROM public.merch_variants WHERE id = p_variant_id AND product_uid = p_product_uid AND is_active AND NOT print_ready
    AND selected_options::text !~* 'arabic|persian' FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public.merch_variant_files (variant_id, files, design_id, product_uid, page_count, proof_reference, confirmed_by, confirmed_at, paused_at, updated_at)
  VALUES (p_variant_id, '[]'::jsonb, p_design_id, p_product_uid, p_page_count, p_proof_reference, p_admin_id, now(), NULL, now())
  ON CONFLICT (variant_id) DO UPDATE SET files = excluded.files, design_id = excluded.design_id, product_uid = excluded.product_uid, page_count = excluded.page_count,
    proof_reference = excluded.proof_reference, confirmed_by = excluded.confirmed_by, confirmed_at = excluded.confirmed_at, paused_at = NULL, updated_at = now();
  UPDATE public.merch_variants SET print_ready = true WHERE id = p_variant_id;
  INSERT INTO public.audit_logs (admin_id, action) VALUES (p_admin_id, 'Merch Gelato design linked and checkout opened for option ' || p_variant_id || ' (design ' || p_design_id || ')');
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.register_merch_design(uuid, text, uuid, integer, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_merch_design(uuid, text, uuid, integer, text, uuid) TO service_role;