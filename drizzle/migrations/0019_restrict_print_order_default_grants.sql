REVOKE ALL ON public.print_orders FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.print_orders TO authenticated;
GRANT ALL ON public.print_orders TO service_role;