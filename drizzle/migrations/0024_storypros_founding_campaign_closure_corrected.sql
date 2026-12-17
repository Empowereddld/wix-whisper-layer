-- CORRECTED version of 0023_storypros_founding_campaign_closure (2026-12-17).
-- The original was rejected with: permission denied to set parameter
-- "storypros.point_award_context" (42501). Function-level SET clauses for a
-- custom setting need a superuser, which the migration role is not.
-- Only change: the three verification functions clear the same two settings
-- inside their bodies (on entry and straight after their member update)
-- instead of declaring them in the function header. Nothing else differs.

-- Story Pros founding-campaign closure controls.
-- Installing this migration stops new founding registrations. The separate
-- close_storypros_founding_campaign() action ends earning and starts grace.
-- Neither action rewrites any existing member or reward.

CREATE TABLE IF NOT EXISTS public.storypros_campaign_control (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  closed_at timestamptz,
  verification_grace_ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((closed_at IS NULL) = (verification_grace_ends_at IS NULL))
);

INSERT INTO public.storypros_campaign_control (id)
VALUES (true)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.storypros_campaign_control ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.storypros_campaign_control FROM PUBLIC, anon, authenticated, service_role;

ALTER TABLE public.storybuilders_waitlist
  ADD COLUMN IF NOT EXISTS speech_professional_claimed_at timestamptz;

-- The ALTER above serializes installation with inserts already in progress.
-- Record the stop once, after acquiring the waitlist lock. A retry preserves it.
ALTER TABLE public.storypros_campaign_control
  ADD COLUMN IF NOT EXISTS registration_closed_at timestamptz;

UPDATE public.storypros_campaign_control
SET registration_closed_at = COALESCE(closed_at, clock_timestamp())
WHERE id = true AND registration_closed_at IS NULL;

CREATE TABLE IF NOT EXISTS public.storypros_launch_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  source text NOT NULL DEFAULT 'storypros-closed-waitlist',
  consent_text_version text NOT NULL DEFAULT 'storypros-launch-notify-v1',
  requested_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.storypros_launch_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.storypros_launch_notifications FROM PUBLIC, anon, authenticated, service_role;
GRANT INSERT, SELECT ON public.storypros_launch_notifications TO service_role;

CREATE OR REPLACE FUNCTION public.get_storypros_campaign_status()
RETURNS jsonb
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'registration_closed', c.registration_closed_at IS NOT NULL OR c.closed_at IS NOT NULL,
    'registration_closed_at', c.registration_closed_at,
    'closed', c.closed_at IS NOT NULL,
    'closed_at', c.closed_at,
    'verification_grace_ends_at', c.verification_grace_ends_at,
    'verification_grace_active', c.closed_at IS NOT NULL
      AND clock_timestamp() <= c.verification_grace_ends_at
  )
  FROM public.storypros_campaign_control AS c
  WHERE c.id = true;
$$;

REVOKE ALL ON FUNCTION public.get_storypros_campaign_status() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_storypros_campaign_status() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.close_storypros_founding_campaign()
RETURNS TABLE(closed_at timestamptz, verification_grace_ends_at timestamptz, already_closed boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_state public.storypros_campaign_control%ROWTYPE;
  v_cutoff timestamptz;
BEGIN
  -- EXECUTE is restricted to service_role below. This also supports modern JWT claims.
  SELECT * INTO v_state
  FROM public.storypros_campaign_control
  WHERE id = true
  FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'storypros_campaign_status_unavailable'; END IF;
  IF v_state.closed_at IS NULL THEN
    v_cutoff := clock_timestamp();
    UPDATE public.storypros_campaign_control AS c
    SET closed_at = v_cutoff,
        verification_grace_ends_at = v_cutoff + interval '336 hours'
    WHERE c.id = true
    RETURNING c.* INTO v_state;
    RETURN QUERY SELECT v_state.closed_at, v_state.verification_grace_ends_at, false;
  ELSE
    RETURN QUERY SELECT v_state.closed_at, v_state.verification_grace_ends_at, true;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.close_storypros_founding_campaign() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.close_storypros_founding_campaign() TO service_role;

-- Stale forms and old server versions must also respect the registration stop.
CREATE OR REPLACE FUNCTION public.guard_storypros_founding_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_closed_at timestamptz;
BEGIN
  SELECT COALESCE(c.registration_closed_at, c.closed_at) INTO v_closed_at
  FROM public.storypros_campaign_control AS c
  WHERE c.id = true
  FOR SHARE;

  IF NOT FOUND THEN RAISE EXCEPTION 'storypros_campaign_status_unavailable'; END IF;

  IF v_closed_at IS NOT NULL THEN
    RAISE EXCEPTION 'storypros_founding_campaign_closed' USING ERRCODE = 'P0001';
  END IF;

  IF COALESCE(NEW.is_speech_professional, false)
     AND NEW.speech_professional_claimed_at IS NULL THEN
    NEW.speech_professional_claimed_at := clock_timestamp();
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS storypros_founding_signup_gate ON public.storybuilders_waitlist;
CREATE TRIGGER storypros_founding_signup_gate
BEFORE INSERT ON public.storybuilders_waitlist
FOR EACH ROW EXECUTE FUNCTION public.guard_storypros_founding_signup();

CREATE OR REPLACE FUNCTION public.guard_storypros_slp_claim()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(OLD.is_speech_professional, false)
     OR NOT COALESCE(NEW.is_speech_professional, false) THEN
    RETURN NEW;
  END IF;

  -- Later role edits may be saved but never qualify as pre-cutoff claims.
  NEW.speech_professional_claimed_at := clock_timestamp();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS storypros_slp_claim_gate ON public.storybuilders_waitlist;
CREATE TRIGGER storypros_slp_claim_gate
BEFORE UPDATE OF is_speech_professional ON public.storybuilders_waitlist
FOR EACH ROW EXECUTE FUNCTION public.guard_storypros_slp_claim();

-- Lock the shared cutoff row before UPDATE acquires member-row locks. This
-- keeps every point/coin/SLP-claim path in the same lock order as the close
-- and verification RPCs, avoiding deadlocks under concurrent referral work.
CREATE OR REPLACE FUNCTION public.lock_storypros_campaign_for_member_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM 1
  FROM public.storypros_campaign_control AS c
  WHERE c.id = true
  FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'storypros_campaign_status_unavailable'; END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS storypros_campaign_award_statement_lock ON public.storybuilders_waitlist;
CREATE TRIGGER storypros_campaign_award_statement_lock
BEFORE UPDATE ON public.storybuilders_waitlist
FOR EACH STATEMENT EXECUTE FUNCTION public.lock_storypros_campaign_for_member_update();

-- A final database guard covers tracked RPCs, historical RPCs, Edge Functions,
-- and any future pathway that tries to increase campaign points or coins.
-- Only the verification RPCs below may opt into the 14-day pre-cutoff grace.
CREATE OR REPLACE FUNCTION public.guard_storypros_campaign_award()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_closed_at timestamptz;
  v_grace_ends_at timestamptz;
  v_context text := current_setting('storypros.point_award_context', true);
  v_event_at timestamptz := NULLIF(current_setting('storypros.verification_event_at', true), '')::timestamptz;
BEGIN
  IF COALESCE(NEW.points, 0) <= COALESCE(OLD.points, 0)
     AND COALESCE((to_jsonb(NEW)->>'coins')::integer, 0) <= COALESCE((to_jsonb(OLD)->>'coins')::integer, 0)
     AND COALESCE(NEW.invite_count, 0) <= COALESCE(OLD.invite_count, 0) THEN
    RETURN NEW;
  END IF;

  SELECT c.closed_at, c.verification_grace_ends_at
    INTO v_closed_at, v_grace_ends_at
  FROM public.storypros_campaign_control AS c
  WHERE c.id = true;

  IF v_closed_at IS NULL THEN
    RETURN NEW;
  END IF;

  IF v_context = 'verification'
     AND OLD.created_at < v_closed_at
     AND v_event_at IS NOT NULL
     AND v_event_at <= v_grace_ends_at THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'storypros_founding_campaign_closed' USING ERRCODE = 'P0001';
END;
$$;

DROP TRIGGER IF EXISTS storypros_campaign_award_gate ON public.storybuilders_waitlist;
CREATE TRIGGER storypros_campaign_award_gate
BEFORE UPDATE ON public.storybuilders_waitlist
FOR EACH ROW EXECUTE FUNCTION public.guard_storypros_campaign_award();

-- Verification awards are the only points that may be added during grace.
-- The signup row's trusted database created_at is the activity cutoff check.
CREATE OR REPLACE FUNCTION public.verify_waitlist_and_award(
  p_waitlist_id uuid,
  p_bonus integer DEFAULT 15
)
RETURNS TABLE(
  out_verified_now boolean,
  out_already_verified boolean,
  out_email text,
  out_name text,
  out_referral_code text,
  out_welcome_sent_at timestamptz,
  out_new_points integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_control public.storypros_campaign_control%ROWTYPE;
  v_member public.storybuilders_waitlist%ROWTYPE;
  v_verified_at timestamptz;
BEGIN
  -- Start from an empty award context, whatever the caller's session holds.
  PERFORM set_config('storypros.point_award_context', '', true);
  PERFORM set_config('storypros.verification_event_at', '', true);
  SELECT * INTO v_control
  FROM public.storypros_campaign_control
  WHERE id = true
  FOR SHARE;

  SELECT * INTO v_member
  FROM public.storybuilders_waitlist
  WHERE id = p_waitlist_id
  FOR UPDATE;

  IF NOT FOUND OR v_member.deleted_at IS NOT NULL THEN
    RETURN QUERY SELECT false, false, NULL::text, NULL::text, NULL::text, NULL::timestamptz, NULL::integer;
    RETURN;
  END IF;

  IF v_member.email_verified THEN
    RETURN QUERY SELECT false, true, v_member.email, v_member.name, v_member.referral_code,
      v_member.welcome_sent_at, v_member.points;
    RETURN;
  END IF;

  v_verified_at := clock_timestamp();
  IF v_control.closed_at IS NOT NULL
     AND (v_member.created_at >= v_control.closed_at
       OR (v_verified_at > v_control.verification_grace_ends_at AND p_bonus <> 0)) THEN
    RETURN QUERY SELECT false, false, v_member.email, v_member.name, v_member.referral_code,
      v_member.welcome_sent_at, v_member.points;
    RETURN;
  END IF;

  IF v_control.closed_at IS NOT NULL THEN
    PERFORM set_config('storypros.point_award_context', 'verification', true);
    PERFORM set_config('storypros.verification_event_at', v_verified_at::text, true);
  END IF;

  UPDATE public.storybuilders_waitlist
  SET email_verified = true,
      verified_at = v_verified_at,
      points = COALESCE(points, 0) + COALESCE(p_bonus, 0)
  WHERE id = v_member.id;
  PERFORM set_config('storypros.point_award_context', '', true);
  PERFORM set_config('storypros.verification_event_at', '', true);

  IF v_control.closed_at IS NOT NULL AND v_verified_at <= v_control.verification_grace_ends_at THEN
    PERFORM public.award_referral_for_member(v_member.id);
  END IF;

  RETURN QUERY SELECT true, false, v_member.email, v_member.name, v_member.referral_code,
    v_member.welcome_sent_at, COALESCE(v_member.points, 0) + COALESCE(p_bonus, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.verify_waitlist_and_award(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_waitlist_and_award(uuid, integer) TO service_role;

-- A repair batch started earlier may still be running when the switch flips.
-- Only the member's token verification can use grace. Fence each repair row.
CREATE OR REPLACE FUNCTION public.repair_open_storypros_verification(p_waitlist_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cutoff timestamptz;
BEGIN
  SELECT c.closed_at INTO v_cutoff FROM public.storypros_campaign_control AS c
  WHERE c.id = true FOR SHARE;
  IF NOT FOUND OR v_cutoff IS NOT NULL THEN RETURN NULL; END IF;
  RETURN (SELECT to_jsonb(v) FROM public.verify_waitlist_and_award(p_waitlist_id, 15) AS v);
END;
$$;
REVOKE ALL ON FUNCTION public.repair_open_storypros_verification(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.repair_open_storypros_verification(uuid) TO service_role;

-- Referral points remain idempotent and may be fulfilled only when the
-- referred signup happened before cutoff and its verification was completed
-- by the grace deadline. Existing historical ledger rows are left untouched.
CREATE OR REPLACE FUNCTION public.award_referral_for_member(p_member_id uuid)
RETURNS TABLE(awarded boolean, referrer_email text, referrer_name text, member_name text, referrer_new_points integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_control public.storypros_campaign_control%ROWTYPE;
  m RECORD;
  r RECORD;
  a RECORD;
  v_award integer := 0;
  v_bonus integer := 0;
  v_inserted uuid;
  v_multiplier integer;
BEGIN
  -- Start from an empty award context, whatever the caller's session holds.
  PERFORM set_config('storypros.point_award_context', '', true);
  PERFORM set_config('storypros.verification_event_at', '', true);
  SELECT * INTO v_control
  FROM public.storypros_campaign_control
  WHERE id = true
  FOR SHARE;

  SELECT id, name, email, referred_by_code, email_verified, verified_at,
         speech_professional_verified, deleted_at, created_at
    INTO m
  FROM public.storybuilders_waitlist
  WHERE id = p_member_id
  FOR UPDATE;

  IF NOT FOUND OR m.deleted_at IS NOT NULL OR m.email_verified IS NOT TRUE
     OR m.referred_by_code IS NULL THEN
    RETURN QUERY SELECT false, NULL::text, NULL::text, NULL::text, NULL::integer;
    RETURN;
  END IF;

  IF v_control.closed_at IS NOT NULL
     AND (m.created_at >= v_control.closed_at
       OR m.verified_at IS NULL
       OR m.verified_at > v_control.verification_grace_ends_at) THEN
    RETURN QUERY SELECT false, NULL::text, NULL::text, NULL::text, NULL::integer;
    RETURN;
  END IF;

  SELECT id, name, email, points, first_referral_bonus_awarded
    INTO r
  FROM public.storybuilders_waitlist
  WHERE referral_code = m.referred_by_code AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND OR r.id = m.id OR lower(r.email) = lower(m.email) THEN
    RETURN QUERY SELECT false, NULL::text, NULL::text, NULL::text, NULL::integer;
    RETURN;
  END IF;

  v_multiplier := public.apply_tier_multiplier(r.points, 1);
  INSERT INTO public.referral_awards
    (referred_id, referrer_id, points_awarded, professional_bonus_points, professional_bonus_multiplier)
  VALUES (m.id, r.id, 0, 0, v_multiplier)
  ON CONFLICT (referred_id) DO NOTHING
  RETURNING referred_id INTO v_inserted;

  IF v_inserted IS NOT NULL THEN
    v_award := public.apply_tier_multiplier(r.points, 25);
    IF NOT r.first_referral_bonus_awarded THEN
      v_award := v_award + public.apply_tier_multiplier(r.points, 10);
    END IF;
    IF m.speech_professional_verified IS TRUE THEN
      v_bonus := 25 * v_multiplier;
    END IF;
    v_award := v_award + v_bonus;

    IF v_control.closed_at IS NOT NULL THEN
      PERFORM set_config('storypros.point_award_context', 'verification', true);
      PERFORM set_config('storypros.verification_event_at', m.verified_at::text, true);
    END IF;

    UPDATE public.storybuilders_waitlist
    SET points = points + v_award,
        invite_count = invite_count + 1,
        first_referral_bonus_awarded = true
    WHERE id = r.id;
    PERFORM set_config('storypros.point_award_context', '', true);
    PERFORM set_config('storypros.verification_event_at', '', true);

    UPDATE public.referral_awards
    SET points_awarded = v_award,
        professional_bonus_points = v_bonus,
        professional_bonus_awarded_at = CASE WHEN v_bonus > 0 THEN clock_timestamp() ELSE NULL END
    WHERE referred_id = m.id;
  ELSE
    SELECT * INTO a FROM public.referral_awards WHERE referred_id = m.id FOR UPDATE;
    IF m.speech_professional_verified IS NOT TRUE
       OR a.referrer_id IS DISTINCT FROM r.id
       OR a.professional_bonus_points IS DISTINCT FROM 0
       OR a.professional_bonus_multiplier IS NULL THEN
      RETURN QUERY SELECT false, NULL::text, NULL::text, NULL::text, NULL::integer;
      RETURN;
    END IF;

    v_award := 25 * a.professional_bonus_multiplier;
    IF v_control.closed_at IS NOT NULL THEN
      PERFORM set_config('storypros.point_award_context', 'verification', true);
      PERFORM set_config('storypros.verification_event_at', m.verified_at::text, true);
    END IF;

    UPDATE public.referral_awards
    SET professional_bonus_points = v_award,
        professional_bonus_awarded_at = clock_timestamp(),
        points_awarded = points_awarded + v_award
    WHERE referred_id = m.id;

    UPDATE public.storybuilders_waitlist
    SET points = points + v_award
    WHERE id = r.id;
    PERFORM set_config('storypros.point_award_context', '', true);
    PERFORM set_config('storypros.verification_event_at', '', true);
  END IF;

  RETURN QUERY SELECT true, r.email, r.name, m.name, r.points + v_award;
END;
$$;

REVOKE ALL ON FUNCTION public.award_referral_for_member(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.award_referral_for_member(uuid) TO service_role;

-- Admin validation of a pre-cutoff speech-professional claim may complete in
-- the same 14-day grace window. Claims made after cutoff never earn points.
CREATE OR REPLACE FUNCTION public.verify_speech_professional(p_waitlist_id uuid, p_bonus integer)
RETURNS TABLE(success boolean, new_points integer, message text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_control public.storypros_campaign_control%ROWTYPE;
  v_record RECORD;
  v_admin uuid := auth.uid();
BEGIN
  -- Start from an empty award context, whatever the caller's session holds.
  PERFORM set_config('storypros.point_award_context', '', true);
  PERFORM set_config('storypros.verification_event_at', '', true);
  IF NOT public.has_role(v_admin, 'admin'::app_role) THEN
    RETURN QUERY SELECT false, 0, 'Admin only'::text;
    RETURN;
  END IF;

  SELECT * INTO v_control
  FROM public.storypros_campaign_control
  WHERE id = true
  FOR SHARE;

  SELECT id, email, points, is_speech_professional, speech_professional_verified,
         speech_professional_claimed_at, created_at
  INTO v_record
  FROM public.storybuilders_waitlist
  WHERE id = p_waitlist_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 0, 'Not found'::text;
    RETURN;
  END IF;
  IF v_record.speech_professional_verified THEN
    RETURN QUERY SELECT true, v_record.points, 'Already verified'::text;
    RETURN;
  END IF;

  IF v_control.closed_at IS NOT NULL
     AND (NOT v_record.is_speech_professional
       OR (v_record.speech_professional_claimed_at IS NOT NULL
         AND v_record.speech_professional_claimed_at >= v_control.closed_at)
       OR clock_timestamp() > v_control.verification_grace_ends_at) THEN
    RETURN QUERY SELECT false, v_record.points, 'Campaign verification grace period ended'::text;
    RETURN;
  END IF;

  IF v_control.closed_at IS NOT NULL THEN
    PERFORM set_config('storypros.point_award_context', 'verification', true);
    PERFORM set_config('storypros.verification_event_at', clock_timestamp()::text, true);
  END IF;

  UPDATE public.storybuilders_waitlist
  SET speech_professional_verified = true,
      is_speech_professional = true,
      speech_professional_rejected = false,
      points = points + p_bonus
  WHERE id = v_record.id;
  PERFORM set_config('storypros.point_award_context', '', true);
  PERFORM set_config('storypros.verification_event_at', '', true);

  INSERT INTO public.audit_logs (admin_id, action)
  VALUES (v_admin, 'slp.approve waitlist_id=' || v_record.id::text || ' email=' || COALESCE(v_record.email,'') || ' bonus=' || p_bonus::text);

  PERFORM public.award_referral_for_member(v_record.id);
  RETURN QUERY SELECT true, v_record.points + p_bonus, 'Verified and points awarded'::text;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_speech_professional(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_speech_professional(uuid, integer) TO authenticated, service_role;

-- Profile completion remains saveable after the campaign closes, but its
-- optional campaign bonus is awarded only when completion occurs before cutoff.
CREATE OR REPLACE FUNCTION public.complete_storypros_waitlist_profile(p_waitlist_id uuid)
RETURNS TABLE(completed boolean, points_awarded integer, new_points integer, completed_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_control public.storypros_campaign_control%ROWTYPE;
  v_member public.storybuilders_waitlist%ROWTYPE;
  v_award integer := 0;
  v_completed_at timestamptz;
BEGIN
  SELECT * INTO v_control
  FROM public.storypros_campaign_control
  WHERE id = true
  FOR SHARE;

  SELECT * INTO v_member
  FROM public.storybuilders_waitlist
  WHERE id = p_waitlist_id AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND OR v_member.child_age IS NULL
     OR COALESCE(array_length(v_member.hopes, 1), 0) = 0
     OR NULLIF(trim(v_member.hear_about), '') IS NULL THEN
    RETURN QUERY SELECT false, 0, COALESCE(v_member.points, 0), v_member.profile_completed_at;
    RETURN;
  END IF;

  IF v_member.profile_completed_at IS NULL THEN
    v_completed_at := clock_timestamp();
    IF v_control.closed_at IS NULL THEN
      v_award := 10;
    END IF;
    UPDATE public.storybuilders_waitlist
    SET profile_completed_at = v_completed_at,
        points = points + v_award
    WHERE id = v_member.id;
    RETURN QUERY SELECT true, v_award, v_member.points + v_award, v_completed_at;
  ELSE
    RETURN QUERY SELECT true, 0, v_member.points, v_member.profile_completed_at;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_storypros_waitlist_profile(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_storypros_waitlist_profile(uuid) TO service_role;

-- Tier 4 suggestion access is an existing member benefit. Keep it working
-- after closure while ending the attached new-point award.
CREATE OR REPLACE FUNCTION public.submit_waitlist_suggestion(
  p_referral_code text,
  p_text text,
  p_category text,
  p_points integer
)
RETURNS TABLE(success boolean, suggestion_id uuid, new_points integer, message text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user RECORD;
  v_closed_at timestamptz;
  v_new_id uuid;
  v_text text;
  v_title text;
  v_award integer := 0;
BEGIN
  v_text := trim(coalesce(p_text, ''));
  IF length(v_text) < 3 THEN
    RETURN QUERY SELECT false, NULL::uuid, 0, 'Suggestion is too short'::text;
    RETURN;
  END IF;
  IF length(v_text) > 280 THEN
    RETURN QUERY SELECT false, NULL::uuid, 0, 'Suggestion must be 280 characters or fewer'::text;
    RETURN;
  END IF;

  SELECT c.closed_at INTO v_closed_at
  FROM public.storypros_campaign_control AS c
  WHERE c.id = true
  FOR SHARE;

  SELECT id, points INTO v_user
  FROM public.storybuilders_waitlist
  WHERE referral_code = p_referral_code AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, NULL::uuid, 0, 'User not found'::text;
    RETURN;
  END IF;
  IF v_user.points < 130 THEN
    RETURN QUERY SELECT false, NULL::uuid, v_user.points, 'Tier 4 required to submit suggestions'::text;
    RETURN;
  END IF;

  v_title := left(v_text, 80);
  INSERT INTO public.waitlist_suggestions (waitlist_id, title, description, category)
  VALUES (v_user.id, v_title, v_text, COALESCE(p_category, 'general'))
  RETURNING id INTO v_new_id;

  IF v_closed_at IS NULL THEN
    v_award := COALESCE(p_points, 0);
    IF v_award > 0 THEN
      UPDATE public.storybuilders_waitlist
      SET points = points + v_award
      WHERE id = v_user.id;
    END IF;
  END IF;

  RETURN QUERY SELECT true, v_new_id, v_user.points + v_award,
    CASE WHEN v_closed_at IS NULL THEN 'Suggestion submitted' ELSE 'Suggestion submitted; founding campaign is closed' END;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_waitlist_suggestion(text, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_waitlist_suggestion(text, text, text, integer) TO service_role;
