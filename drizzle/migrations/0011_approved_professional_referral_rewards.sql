ALTER TABLE public.referral_awards ADD COLUMN professional_bonus_points integer;
ALTER TABLE public.referral_awards ADD COLUMN professional_bonus_multiplier integer;
ALTER TABLE public.referral_awards ADD COLUMN professional_bonus_awarded_at timestamptz;
COMMENT ON COLUMN public.referral_awards.professional_bonus_points IS 'NULL: historical award with unknown bonus breakdown, never automatically top up. 0: new referral awaiting approval. Positive: professional bonus already awarded.';
COMMENT ON COLUMN public.referral_awards.professional_bonus_multiplier IS 'Tier multiplier at original referral award, preserved for delayed administrator approval.';

CREATE OR REPLACE FUNCTION public.award_referral_for_member(p_member_id uuid)
RETURNS TABLE(awarded boolean, referrer_email text, referrer_name text, member_name text, referrer_new_points integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  m RECORD; r RECORD; a RECORD; v_award integer := 0; v_bonus integer := 0; v_inserted uuid; v_multiplier integer;
BEGIN
  SELECT id, name, email, referred_by_code, email_verified, speech_professional_verified, deleted_at
    INTO m FROM public.storybuilders_waitlist WHERE id = p_member_id FOR UPDATE;
  IF NOT FOUND OR m.deleted_at IS NOT NULL OR m.email_verified IS NOT TRUE OR m.referred_by_code IS NULL THEN
    RETURN QUERY SELECT false, NULL::text, NULL::text, NULL::text, NULL::integer; RETURN;
  END IF;
  SELECT id, name, email, points, first_referral_bonus_awarded INTO r
    FROM public.storybuilders_waitlist WHERE referral_code = m.referred_by_code AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND OR r.id = m.id OR lower(r.email) = lower(m.email) THEN
    RETURN QUERY SELECT false, NULL::text, NULL::text, NULL::text, NULL::integer; RETURN;
  END IF;
  v_multiplier := public.apply_tier_multiplier(r.points, 1);
  INSERT INTO public.referral_awards (referred_id, referrer_id, points_awarded, professional_bonus_points, professional_bonus_multiplier)
    VALUES (m.id, r.id, 0, 0, v_multiplier)
    ON CONFLICT (referred_id) DO NOTHING RETURNING referred_id INTO v_inserted;
  IF v_inserted IS NOT NULL THEN
    v_award := public.apply_tier_multiplier(r.points, 25);
    IF NOT r.first_referral_bonus_awarded THEN
      v_award := v_award + public.apply_tier_multiplier(r.points, 10);
    END IF;
    IF m.speech_professional_verified IS TRUE THEN
      v_bonus := 25 * v_multiplier;
    END IF;
    v_award := v_award + v_bonus;
    UPDATE public.storybuilders_waitlist
      SET points = points + v_award, invite_count = invite_count + 1, first_referral_bonus_awarded = true WHERE id = r.id;
    UPDATE public.referral_awards SET points_awarded = v_award, professional_bonus_points = v_bonus,
      professional_bonus_awarded_at = CASE WHEN v_bonus > 0 THEN now() ELSE NULL END WHERE referred_id = m.id;
  ELSE
    SELECT * INTO a FROM public.referral_awards WHERE referred_id = m.id FOR UPDATE;
    -- NULL historical markers deliberately fail closed: the old breakdown is unknown.
    IF m.speech_professional_verified IS NOT TRUE OR a.referrer_id IS DISTINCT FROM r.id
       OR a.professional_bonus_points IS DISTINCT FROM 0 OR a.professional_bonus_multiplier IS NULL THEN
      RETURN QUERY SELECT false, NULL::text, NULL::text, NULL::text, NULL::integer; RETURN;
    END IF;
    v_award := 25 * a.professional_bonus_multiplier;
    UPDATE public.referral_awards SET professional_bonus_points = v_award,
      professional_bonus_awarded_at = now(), points_awarded = points_awarded + v_award WHERE referred_id = m.id;
    UPDATE public.storybuilders_waitlist SET points = points + v_award WHERE id = r.id;
  END IF;
  RETURN QUERY SELECT true, r.email, r.name, m.name, r.points + v_award;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.award_referral_for_member(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.award_referral_for_member(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.verify_speech_professional(p_waitlist_id uuid, p_bonus integer)
RETURNS TABLE(success boolean, new_points integer, message text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  v_record RECORD; v_admin uuid := auth.uid();
BEGIN
  IF NOT public.has_role(v_admin, 'admin'::app_role) THEN
    RETURN QUERY SELECT false, 0, 'Admin only'::text; RETURN;
  END IF;
  SELECT id, email, points, speech_professional_verified INTO v_record
    FROM public.storybuilders_waitlist WHERE id = p_waitlist_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 0, 'Not found'::text; RETURN;
  END IF;
  IF v_record.speech_professional_verified THEN
    RETURN QUERY SELECT true, v_record.points, 'Already verified'::text; RETURN;
  END IF;
  UPDATE public.storybuilders_waitlist SET speech_professional_verified = true,
    is_speech_professional = true, speech_professional_rejected = false, points = points + p_bonus WHERE id = v_record.id;
  INSERT INTO public.audit_logs (admin_id, action)
    VALUES (v_admin, 'slp.approve waitlist_id=' || v_record.id::text || ' email=' || COALESCE(v_record.email,'') || ' bonus=' || p_bonus::text);
  -- Same transaction: only new, explicitly tracked referrals can receive the deferred bonus.
  PERFORM public.award_referral_for_member(v_record.id);
  RETURN QUERY SELECT true, v_record.points + p_bonus, 'Verified and points awarded'::text;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.verify_speech_professional(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_speech_professional(uuid, integer) TO authenticated, service_role;