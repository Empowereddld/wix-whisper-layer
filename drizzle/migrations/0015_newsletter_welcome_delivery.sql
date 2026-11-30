CREATE TABLE public.newsletter_welcome_delivery (email text PRIMARY KEY, state text NOT NULL CHECK (state IN ('sending','sent','failed')), attempts integer NOT NULL DEFAULT 1, claimed_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.newsletter_welcome_delivery TO service_role;
REVOKE ALL ON public.newsletter_welcome_delivery FROM anon, authenticated;
ALTER TABLE public.newsletter_welcome_delivery ENABLE ROW LEVEL SECURITY;
INSERT INTO public.newsletter_welcome_delivery(email,state)
SELECT DISTINCT lower(trim(recipient_email)), 'sent' FROM public.email_send_log WHERE template_name='newsletter_welcome' AND status IN ('sent','delivered','accepted') ON CONFLICT(email) DO NOTHING;
CREATE OR REPLACE FUNCTION public.claim_newsletter_welcome(p_email text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_email text := lower(trim(p_email)); v_claim text;
BEGIN
 IF v_email IS NULL OR length(v_email)>254 OR v_email NOT LIKE '%@%' THEN RETURN false; END IF;
 INSERT INTO public.newsletter_welcome_delivery AS d(email,state) VALUES(v_email,'sending')
 ON CONFLICT(email) DO UPDATE SET state='sending', attempts=d.attempts+1, claimed_at=now()
 WHERE d.state='failed' AND d.attempts<5 RETURNING email INTO v_claim;
 RETURN v_claim IS NOT NULL;
END; $$;
REVOKE ALL ON FUNCTION public.claim_newsletter_welcome(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_newsletter_welcome(text) TO service_role;