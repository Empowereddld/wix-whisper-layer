// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const migration = readFileSync("drizzle/migrations/0011_approved_professional_referral_rewards.sql", "utf8");
const referrer = "00000000-0000-0000-0000-000000000001";
const member = "00000000-0000-0000-0000-000000000002";
const admin = "00000000-0000-0000-0000-000000000003";
let db: PGlite;

beforeEach(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    CREATE TYPE public.app_role AS ENUM ('admin','user');
    CREATE TABLE public.user_roles(user_id uuid, role public.app_role);
    INSERT INTO public.user_roles VALUES ('${admin}', 'admin');
    CREATE FUNCTION public.has_role(u uuid, r public.app_role) RETURNS boolean LANGUAGE sql AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=u AND role=r) $$;
    CREATE FUNCTION public.apply_tier_multiplier(p integer, b integer) RETURNS integer LANGUAGE sql IMMUTABLE AS $$ SELECT CASE WHEN p >= 250 THEN b*2 ELSE b END $$;
    CREATE TABLE public.storybuilders_waitlist(id uuid PRIMARY KEY, name text, email text, referral_code text UNIQUE, referred_by_code text, email_verified boolean DEFAULT true, is_speech_professional boolean DEFAULT false, speech_professional_verified boolean DEFAULT false, speech_professional_rejected boolean DEFAULT false, deleted_at timestamptz, points integer DEFAULT 10, invite_count integer DEFAULT 0, first_referral_bonus_awarded boolean DEFAULT false);
    CREATE TABLE public.referral_awards(referred_id uuid PRIMARY KEY REFERENCES public.storybuilders_waitlist(id), referrer_id uuid REFERENCES public.storybuilders_waitlist(id), points_awarded integer, created_at timestamptz DEFAULT now());
    CREATE TABLE public.audit_logs(admin_id uuid, action text);
    INSERT INTO public.storybuilders_waitlist(id,name,email,referral_code) VALUES ('${referrer}','Referrer','referrer@example.test','ref');
    INSERT INTO public.storybuilders_waitlist(id,name,email,referral_code,referred_by_code,is_speech_professional) VALUES ('${member}','Member','member@example.test','member','ref',true);
  `);
  await db.exec(migration);
});
afterEach(async () => { await db.close(); });

async function points(id = referrer) {
  const result = await db.query<{ points: number; invite_count: number }>("SELECT points,invite_count FROM public.storybuilders_waitlist WHERE id=$1", [id]);
  return result.rows[0];
}
async function award() { return db.query("SELECT * FROM public.award_referral_for_member($1)", [member]); }
async function approve() {
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [admin]);
  return db.query("SELECT * FROM public.verify_speech_professional($1,25)", [member]);
}

describe("database professional referral authorization", () => {
  it("self-claimed professional status earns only 25 referral plus 10 first bonus", async () => {
    await award();
    expect(await points()).toEqual({ points: 45, invite_count: 1 });
  });
  it("approved status preserves the additional 25 professional bonus", async () => {
    await approve(); await award();
    expect(await points()).toEqual({ points: 70, invite_count: 1 });
    expect((await points(member)).points).toBe(35);
  });
  it("delayed administrator approval awards the extra bonus exactly once", async () => {
    await award(); await approve(); await approve(); await award();
    expect(await points()).toEqual({ points: 70, invite_count: 1 });
    expect((await points(member)).points).toBe(35);
    const ledger = await db.query("SELECT professional_bonus_points,points_awarded FROM public.referral_awards");
    expect(ledger.rows).toEqual([{ professional_bonus_points: 25, points_awarded: 60 }]);
  });
  it("preserves doubled awards at 250 points and the original multiplier after delay", async () => {
    await db.query("UPDATE public.storybuilders_waitlist SET points=250 WHERE id=$1", [referrer]);
    await award();
    expect((await points()).points).toBe(320);
    await approve(); await award();
    expect((await points()).points).toBe(370);
  });
  it("crossing tier 5 does not increase a deferred bonus retroactively", async () => {
    await db.query("UPDATE public.storybuilders_waitlist SET points=240 WHERE id=$1", [referrer]);
    await award(); await approve();
    expect((await points()).points).toBe(300);
  });
  it("preserves ordinary repeat-referral amounts without repeating the first bonus", async () => {
    await db.query("UPDATE public.storybuilders_waitlist SET first_referral_bonus_awarded=true WHERE id=$1", [referrer]);
    await award(); await award();
    expect(await points()).toEqual({ points: 35, invite_count: 1 });
  });
  it("never automatically changes historical awards with unknown breakdown", async () => {
    await db.query("INSERT INTO public.referral_awards(referred_id,referrer_id,points_awarded) VALUES($1,$2,NULL)", [member,referrer]);
    await approve(); await award();
    expect(await points()).toEqual({ points: 10, invite_count: 0 });
    expect((await db.query("SELECT points_awarded,professional_bonus_points FROM public.referral_awards")).rows).toEqual([{ points_awarded: null, professional_bonus_points: null }]);
  });
  it("non-administrators cannot approve professional status", async () => {
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [member]);
    const result = await db.query("SELECT * FROM public.verify_speech_professional($1,25)", [member]);
    expect(result.rows[0]).toMatchObject({ success: false, message: "Admin only" });
    expect((await points(member)).points).toBe(10);
  });
  it("anonymous and signed-in clients cannot directly award points", async () => {
    const result = await db.query("SELECT has_function_privilege('anon','public.award_referral_for_member(uuid)','EXECUTE') AS anon,has_function_privilege('authenticated','public.award_referral_for_member(uuid)','EXECUTE') AS member,has_function_privilege('service_role','public.award_referral_for_member(uuid)','EXECUTE') AS service");
    expect(result.rows).toEqual([{ anon: false, member: false, service: true }]);
  });
  it("unverified email cannot grant base or professional rewards", async () => {
    await db.query("UPDATE public.storybuilders_waitlist SET email_verified=false WHERE id=$1", [member]);
    await approve(); await award();
    expect(await points()).toEqual({ points: 10, invite_count: 0 });
  });
  it("self-referrals and missing referrers cannot consume a valid award", async () => {
    await db.query("UPDATE public.storybuilders_waitlist SET referred_by_code='member' WHERE id=$1", [member]);
    await award();
    expect((await points(member)).points).toBe(10);
    await db.query("UPDATE public.storybuilders_waitlist SET referred_by_code='missing' WHERE id=$1", [member]);
    await award();
    expect((await db.query("SELECT count(*)::integer AS count FROM public.referral_awards")).rows).toEqual([{ count: 0 }]);
  });
});