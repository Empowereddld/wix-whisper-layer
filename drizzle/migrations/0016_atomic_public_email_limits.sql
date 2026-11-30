CREATE OR REPLACE FUNCTION public.claim_public_email_limits(p_limits jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE l jsonb; n integer; t timestamptz := clock_timestamp();
BEGIN
 IF jsonb_typeof(p_limits) IS DISTINCT FROM 'array' OR jsonb_array_length(p_limits) NOT BETWEEN 1 AND 8 THEN RETURN false; END IF;
 FOR l IN SELECT value FROM jsonb_array_elements(p_limits) LOOP
  IF coalesce(l->>'bucket','') !~ '^[a-z0-9:-]{1,80}$' OR coalesce(l->>'key_hash','') !~ '^[a-f0-9]{64}$'
   OR coalesce(l->>'max','') !~ '^[0-9]{1,4}$' OR coalesce(l->>'window_min','') !~ '^[0-9]{1,4}$'
   OR (l->>'max')::int NOT BETWEEN 1 AND 1000 OR (l->>'window_min')::int NOT BETWEEN 1 AND 2880 THEN RETURN false; END IF;
 END LOOP;
 FOR l IN SELECT value FROM jsonb_array_elements(p_limits) ORDER BY value->>'bucket',value->>'key_hash' LOOP
  PERFORM pg_advisory_xact_lock(hashtextextended((l->>'bucket') || ':' || (l->>'key_hash'),0));
 END LOOP;
 FOR l IN SELECT value FROM jsonb_array_elements(p_limits) LOOP
  SELECT count(*) INTO n FROM public.email_rate_limits WHERE bucket=l->>'bucket' AND key_hash=l->>'key_hash'
   AND created_at >= t - make_interval(mins => (l->>'window_min')::int);
  IF n >= (l->>'max')::int THEN RETURN false; END IF;
 END LOOP;
 INSERT INTO public.email_rate_limits(bucket,key_hash,created_at)
 SELECT value->>'bucket',value->>'key_hash',t FROM jsonb_array_elements(p_limits);
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.claim_public_email_limits(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_public_email_limits(jsonb) TO service_role;