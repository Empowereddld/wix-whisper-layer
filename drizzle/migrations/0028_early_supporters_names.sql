CREATE FUNCTION public.get_early_supporters_names()
RETURNS text[]
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT coalesce(array_agg(display_name ORDER BY created_at), '{}'::text[])
  FROM (
    SELECT
      created_at,
      CASE
        WHEN array_length(parts, 1) = 1 THEN parts[1]
        ELSE parts[1] || ' ' || upper(left(parts[array_length(parts, 1)], 1)) || '.'
      END AS display_name
    FROM (
      SELECT
        created_at,
        string_to_array(btrim(regexp_replace(name, '[[:space:]]+', ' ', 'g')), ' ') AS parts
      FROM public.storybuilders_waitlist
      WHERE deleted_at IS NULL AND email_verified IS TRUE
      ORDER BY created_at
      LIMIT 500
    ) s
    WHERE array_length(parts, 1) IS NOT NULL
  ) m;
$function$;

REVOKE ALL ON FUNCTION public.get_early_supporters_names() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_early_supporters_names() TO anon, authenticated, service_role;