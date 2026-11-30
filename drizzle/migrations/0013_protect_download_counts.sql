CREATE TABLE public.download_count_ledger (
  user_id uuid NOT NULL,
  resource_id uuid NOT NULL,
  counted_hour timestamptz NOT NULL,
  PRIMARY KEY (user_id, resource_id, counted_hour)
);
GRANT ALL ON public.download_count_ledger TO service_role;
ALTER TABLE public.download_count_ledger ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.increment_download_count(resource_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_inserted uuid;
BEGIN
  -- Only signed-in members count, at most once per member, resource and hour.
  IF v_uid IS NULL THEN
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.resources r WHERE r.id = increment_download_count.resource_id AND r.is_published) THEN
    RETURN;
  END IF;
  INSERT INTO public.download_count_ledger (user_id, resource_id, counted_hour)
  VALUES (v_uid, increment_download_count.resource_id, date_trunc('hour', now()))
  ON CONFLICT DO NOTHING
  RETURNING user_id INTO v_inserted;
  IF v_inserted IS NULL THEN
    RETURN;
  END IF;
  UPDATE public.resources r
  SET download_count = COALESCE(r.download_count, 0) + 1
  WHERE r.id = increment_download_count.resource_id;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.increment_download_count(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.increment_download_count(uuid) TO authenticated, service_role;