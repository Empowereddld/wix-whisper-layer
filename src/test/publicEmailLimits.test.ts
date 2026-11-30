// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, expect, it } from "vitest";
const db = new PGlite();
beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE public.email_rate_limits(id bigserial PRIMARY KEY,bucket text,key_hash text,created_at timestamptz DEFAULT now());`);
  await db.exec(readFileSync("drizzle/migrations/0016_atomic_public_email_limits.sql", "utf8"));
});
afterAll(async () => { await db.close(); });
const claim = async (limits: unknown) => (await db.query<{allowed:boolean}>("SELECT public.claim_public_email_limits($1::jsonb) AS allowed", [JSON.stringify(limits)])).rows[0].allowed;
const limit = (bucket: string, max: number, window_min = 1440) => ({bucket,key_hash:"a".repeat(64),max,window_min});
it("shared recovery allowance admits only three daily claims across callers", async () => {
  const l = [limit("recovery-shared:email",3)];
  expect(await Promise.all([claim(l),claim(l),claim(l),claim(l)])).toEqual([true,true,true,false]);
});
it("simultaneous cooldown claims cannot both authorize an email", async () => {
  expect(await Promise.all([claim([limit("test:cooldown",1,15)]),claim([limit("test:cooldown",1,15)])])).toEqual([true,false]);
});
it("failed multi-limit claims do not consume the other allowance", async () => {
  await claim([limit("test:used",1)]);
  expect(await claim([limit("test:used",1),limit("test:unused",1)])).toBe(false);
  expect(await claim([limit("test:unused",1)])).toBe(true);
});
it("only server services may claim email allowances", async () => {
  const {rows} = await db.query(`SELECT has_function_privilege('anon','public.claim_public_email_limits(jsonb)','EXECUTE') AS visitor,
    has_function_privilege('authenticated','public.claim_public_email_limits(jsonb)','EXECUTE') AS member,
    has_function_privilege('service_role','public.claim_public_email_limits(jsonb)','EXECUTE') AS service`);
  expect(rows).toEqual([{visitor:false,member:false,service:true}]);
});
it("malformed limits cannot create unbounded dispatch allowances", async () => {
  expect(await claim([limit("test:bad",0)])).toBe(false);
  expect(await claim([{...limit("test:bad",1),key_hash:"raw email"}])).toBe(false);
});
it("verification modes share a four-resend daily member cap", async () => {
  const l = [limit("resend-verification:member", 4)];
  expect(await Promise.all(Array.from({ length: 6 }, () => claim(l)))).toEqual([true,true,true,true,false,false]);
});
it("referral network claims admit at most three different members daily", async () => {
  const results = await Promise.all(Array.from({ length: 8 }, (_, i) => claim([
    limit("referral-click:ip", 20, 60),
    { ...limit("referral-click:ip-code", 1), key_hash: i.toString(16).padStart(64,"0") },
    limit("referral-click:ip-members", 3),
  ])));
  expect(results.filter(Boolean).length).toBe(3);
});