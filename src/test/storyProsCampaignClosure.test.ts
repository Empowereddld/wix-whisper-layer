// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20261217031500_storypros_founding_campaign_closure_corrected.sql",
  "utf8",
);
const founder = "00000000-0000-0000-0000-000000000001";
const invitee = "00000000-0000-0000-0000-000000000002";
const graceMember = "00000000-0000-0000-0000-000000000003";
const profileMember = "00000000-0000-0000-0000-000000000004";
let db: PGlite;

beforeEach(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    CREATE TYPE public.app_role AS ENUM ('admin','user');
    CREATE TABLE public.user_roles(user_id uuid, role public.app_role);
    CREATE FUNCTION public.has_role(u uuid, r public.app_role) RETURNS boolean LANGUAGE sql AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=u AND role=r) $$;
    CREATE FUNCTION public.apply_tier_multiplier(p integer, b integer) RETURNS integer LANGUAGE sql IMMUTABLE AS $$ SELECT CASE WHEN p >= 250 THEN b*2 ELSE b END $$;
    CREATE TABLE public.storybuilders_waitlist(
      id uuid PRIMARY KEY, name text NOT NULL, email text NOT NULL, referral_code text UNIQUE NOT NULL,
      referred_by_code text, email_verified boolean NOT NULL DEFAULT false, verified_at timestamptz,
      email_verified_at timestamptz, deleted_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
      points integer NOT NULL DEFAULT 10, coins integer NOT NULL DEFAULT 0, invite_count integer NOT NULL DEFAULT 0,
      first_referral_bonus_awarded boolean NOT NULL DEFAULT false, is_speech_professional boolean NOT NULL DEFAULT false,
      speech_professional_verified boolean NOT NULL DEFAULT false, speech_professional_rejected boolean NOT NULL DEFAULT false,
      speech_professional_claimed_at timestamptz, welcome_sent_at timestamptz, profile_completed_at timestamptz,
      child_age integer, hopes text[], hear_about text
    );
    CREATE TABLE public.referral_awards(
      referred_id uuid PRIMARY KEY REFERENCES public.storybuilders_waitlist(id),
      referrer_id uuid REFERENCES public.storybuilders_waitlist(id),
      points_awarded integer, professional_bonus_points integer,
      professional_bonus_multiplier integer, professional_bonus_awarded_at timestamptz,
      created_at timestamptz DEFAULT now()
    );
    CREATE TABLE public.audit_logs(admin_id uuid, action text);
    CREATE TABLE public.waitlist_suggestions(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), waitlist_id uuid, title text,
      description text, category text, status text DEFAULT 'under_review', vote_count integer DEFAULT 0,
      created_at timestamptz DEFAULT now()
    );
    INSERT INTO public.storybuilders_waitlist(id,name,email,referral_code,created_at,points,coins)
      VALUES ('${founder}','Founder','founder@example.test','founder',now()-interval '2 days',130,75);
    INSERT INTO public.storybuilders_waitlist(id,name,email,referral_code,referred_by_code,created_at,points,coins)
      VALUES ('${invitee}','Invitee','invitee@example.test','invitee','founder',now()-interval '1 day',10,0);
    INSERT INTO public.storybuilders_waitlist(id,name,email,referral_code,created_at,points,coins,child_age,hopes,hear_about)
      VALUES ('${graceMember}','Grace','grace@example.test','grace',now()-interval '1 day',10,5,8,ARRAY['confidence'],'friend_or_family');
    INSERT INTO public.storybuilders_waitlist(id,name,email,referral_code,created_at,points,coins,child_age,hopes,hear_about)
      VALUES ('${profileMember}','Profile','profile@example.test','profile',now()-interval '1 day',20,15,8,ARRAY['vocabulary'],'friend_or_family');
  `);
  await db.exec(migration);
});

afterEach(async () => { await db.close(); });

async function closeCampaign() {
  await db.query("SELECT set_config('request.jwt.claim.role','service_role',false)");
  return db.query("SELECT * FROM public.close_storypros_founding_campaign()");
}

async function readMember(id: string) {
  const result = await db.query<{ points: number; coins: number; invite_count: number; email_verified: boolean }>(
    "SELECT points,coins,invite_count,email_verified FROM public.storybuilders_waitlist WHERE id=$1",
    [id],
  );
  return result.rows[0];
}

describe("Story Pros founding-campaign closure", () => {
  it("declares no custom settings in function headers, which the hosted database rejects", () => {
    expect(migration).not.toMatch(/^\s*SET\s+storypros\./m);
  });

  it("leaves no verification award context behind after a grace verification", async () => {
    await closeCampaign();
    await db.query("BEGIN");
    await db.query("SELECT * FROM public.verify_waitlist_and_award($1, 15)", [invitee]);
    const ctx = await db.query<{ c: string }>("SELECT coalesce(current_setting('storypros.point_award_context', true), '') AS c");
    expect(ctx.rows[0].c).toBe("");
    await expect(db.query("UPDATE public.storybuilders_waitlist SET points = points + 500 WHERE id = $1", [founder]))
      .rejects.toThrow(/founding_campaign_closed/);
    await db.query("ROLLBACK");
  });

  it("blocks new registrations and balance changes if the campaign control row is unavailable", async () => {
    await db.query("DELETE FROM public.storypros_campaign_control");
    await expect(db.query("INSERT INTO public.storybuilders_waitlist(id,name,email,referral_code) VALUES(gen_random_uuid(),'Sample','sample@example.test','sample')"))
      .rejects.toThrow(/campaign_status_unavailable/);
    await expect(db.query("UPDATE public.storybuilders_waitlist SET points=points+1 WHERE id=$1", [founder]))
      .rejects.toThrow(/campaign_status_unavailable/);
    await expect(closeCampaign()).rejects.toThrow(/campaign_status_unavailable/);
  });

  it("stops founding inserts on migration before the referral grace clock starts", async () => {
    const status = async () => {
      const result = await db.query<{ state: { registration_closed_at: string } }>(
        "SELECT public.get_storypros_campaign_status() AS state",
      );
      return result.rows[0].state;
    };
    const initial = await status();
    expect(initial).toMatchObject({
      registration_closed: true, registration_closed_at: expect.any(String),
      closed: false, closed_at: null, verification_grace_ends_at: null,
    });
    const existing = await readMember(founder);
    await expect(db.query(`INSERT INTO public.storybuilders_waitlist(id,name,email,referral_code,referred_by_code,created_at)
      VALUES (gen_random_uuid(),'Late','late@example.test','late','founder',now()-interval '1 day')`))
      .rejects.toThrow(/storypros_founding_campaign_closed/);
    await db.query("INSERT INTO public.storypros_launch_notifications(name,email) VALUES('Late','late@example.test')");
    expect(await readMember(founder)).toEqual(existing);
    await db.exec(migration);
    expect(await status()).toEqual(initial);
    await closeCampaign();
    expect(await status()).toMatchObject({ registration_closed_at: initial.registration_closed_at, closed: true });
  });

  it("records one exact cutoff and a 14-day verification window", async () => {
    const closed = await closeCampaign();
    const row = closed.rows[0] as { closed_at: string; verification_grace_ends_at: string; already_closed: boolean };
    expect(row.already_closed).toBe(false);
    expect(new Date(row.verification_grace_ends_at).getTime() - new Date(row.closed_at).getTime()).toBe(14 * 24 * 60 * 60 * 1000);

    const again = await closeCampaign();
    expect((again.rows[0] as { already_closed: boolean }).already_closed).toBe(true);
    expect(new Date((again.rows[0] as { closed_at: string }).closed_at).getTime())
      .toBe(new Date(row.closed_at).getTime());
  });

  it("rejects direct new founding registrations and every post-cutoff point or coin increase", async () => {
    const earnedBeforeClosure = await readMember(founder);
    await closeCampaign();
    expect(await readMember(founder)).toEqual(earnedBeforeClosure);

    await expect(db.query(`INSERT INTO public.storybuilders_waitlist(id,name,email,referral_code,points)
      VALUES ('00000000-0000-0000-0000-000000000099','Late','late@example.test','late',10)`))
      .rejects.toThrow(/storypros_founding_campaign_closed/);

    await expect(db.query("UPDATE public.storybuilders_waitlist SET points=points+1 WHERE id=$1", [founder]))
      .rejects.toThrow(/storypros_founding_campaign_closed/);
    await expect(db.query("UPDATE public.storybuilders_waitlist SET coins=coins+1 WHERE id=$1", [founder]))
      .rejects.toThrow(/storypros_founding_campaign_closed/);
    await expect(db.query("UPDATE public.storybuilders_waitlist SET invite_count=invite_count+1 WHERE id=$1", [founder]))
      .rejects.toThrow(/storypros_founding_campaign_closed/);

    await db.query("UPDATE public.storybuilders_waitlist SET coins=coins-1 WHERE id=$1", [founder]);
    expect(await readMember(founder)).toMatchObject({ points: 130, coins: 74, invite_count: 0 });
  });

  it("prevents an in-flight admin repair batch from confirming an unused token during grace", async () => {
    const repair = (id: string) => db.query("SELECT public.repair_open_storypros_verification($1) AS result", [id]);
    expect((await repair(profileMember)).rows[0]).toMatchObject({ result: { out_verified_now: true } });
    await closeCampaign();
    expect((await repair(invitee)).rows[0]).toEqual({ result: null });
    expect(await readMember(invitee)).toMatchObject({ email_verified: false, points: 10 });
  });

  it("allows pre-cutoff email verification during grace and awards its referral once", async () => {
    await closeCampaign();
    const verified = await db.query(
      "SELECT * FROM public.verify_waitlist_and_award($1,15)",
      [invitee],
    );
    expect(verified.rows[0]).toMatchObject({ out_verified_now: true, out_new_points: 25 });

    await db.query("SELECT * FROM public.award_referral_for_member($1)", [invitee]);
    await db.query("SELECT * FROM public.award_referral_for_member($1)", [invitee]);
    expect(await readMember(founder)).toMatchObject({ points: 165, invite_count: 1 });
    expect(await readMember(invitee)).toMatchObject({ points: 25, email_verified: true });
  });

  it("honours earlier professional claims and denies new claims or non-admin approvals during grace", async () => {
    const adminId = "00000000-0000-0000-0000-000000000088";
    await db.query("UPDATE public.storybuilders_waitlist SET is_speech_professional=true WHERE id=$1", [invitee]);
    await closeCampaign();
    const verify = (id: string) => db.query("SELECT * FROM public.verify_speech_professional($1,25)", [id]);
    expect((await verify(invitee)).rows[0]).toMatchObject({ success: false });
    await db.query("INSERT INTO public.user_roles VALUES($1,'admin')", [adminId]);
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [adminId]);
    expect((await verify(invitee)).rows[0]).toMatchObject({ success: true, new_points: 35 });
    expect((await verify(invitee)).rows[0]).toMatchObject({ success: true, new_points: 35 });
    await db.query("UPDATE public.storybuilders_waitlist SET is_speech_professional=true WHERE id=$1", [profileMember]);
    expect((await verify(profileMember)).rows[0]).toMatchObject({ success: false, new_points: 20 });
  });

  it("still completes a saved profile after closure without awarding new points", async () => {
    await closeCampaign();
    const completion = await db.query(
      "SELECT * FROM public.complete_storypros_waitlist_profile($1)",
      [profileMember],
    );
    expect(completion.rows[0]).toMatchObject({ completed: true, points_awarded: 0, new_points: 20 });
    const saved = await db.query<{ profile_completed_at: string | null }>(
      "SELECT profile_completed_at FROM public.storybuilders_waitlist WHERE id=$1",
      [profileMember],
    );
    expect(saved.rows[0].profile_completed_at).not.toBeNull();
  });

  it("rejects verification after grace but can fulfill a verification completed within grace later", async () => {
    const closed = await closeCampaign();
    expect(closed.rows.length).toBe(1);

    // Model delayed processing: verification happened before the grace deadline,
    // while the idempotent referral-award worker runs after that deadline.
    await db.query(`UPDATE public.storypros_campaign_control
      SET closed_at=clock_timestamp()-interval '15 days',
          verification_grace_ends_at=clock_timestamp()-interval '1 day'
      WHERE id=true`);
    await db.query(`UPDATE public.storybuilders_waitlist
      SET created_at=clock_timestamp()-interval '20 days' WHERE id IN ($1,$2,$3)`, [founder, invitee, graceMember]);
    await db.query(`UPDATE public.storybuilders_waitlist
      SET email_verified=true, verified_at=clock_timestamp()-interval '2 days' WHERE id=$1`, [invitee]);
    await db.query("SELECT * FROM public.award_referral_for_member($1)", [invitee]);
    expect(await readMember(founder)).toMatchObject({ points: 165, invite_count: 1 });

    await db.query(`UPDATE public.storypros_campaign_control
      SET closed_at=clock_timestamp()-interval '15 days',
          verification_grace_ends_at=clock_timestamp()-interval '1 day'
      WHERE id=true`);
    const result = await db.query("SELECT * FROM public.verify_waitlist_and_award($1,15)", [graceMember]);
    expect(result.rows[0]).toMatchObject({ out_verified_now: false, out_already_verified: false, out_new_points: 10 });
    expect(await readMember(graceMember)).toMatchObject({ points: 10, email_verified: false });
    await db.query("UPDATE public.storybuilders_waitlist SET referred_by_code='founder' WHERE id=$1", [graceMember]);
    const access = await db.query("SELECT * FROM public.verify_waitlist_and_award($1,0)", [graceMember]);
    expect(access.rows[0]).toMatchObject({ out_verified_now: true, out_new_points: 10 });
    const referral = await db.query("SELECT * FROM public.award_referral_for_member($1)", [graceMember]);
    expect(referral.rows[0]).toMatchObject({ awarded: false });
    expect(await readMember(graceMember)).toMatchObject({ points: 10, coins: 5, email_verified: true });
    expect(await readMember(founder)).toMatchObject({ points: 165, invite_count: 1 });
  });
});
