CREATE FUNCTION public.get_early_supporters_count()
RETURNS integer
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT count(*)::integer
  FROM public.storybuilders_waitlist
  WHERE deleted_at IS NULL AND email_verified IS TRUE;
$function$;
REVOKE ALL ON FUNCTION public.get_early_supporters_count() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_early_supporters_count() TO anon, authenticated, service_role;