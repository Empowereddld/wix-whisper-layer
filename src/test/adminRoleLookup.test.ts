// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";

const db = new PGlite();
const admin = "00000000-0000-0000-0000-000000000001";
const member = "00000000-0000-0000-0000-000000000002";
beforeAll(async () => {
  await db.exec(`CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT current_setting('request.jwt.claim.role',true) $$;
    CREATE TYPE public.app_role AS ENUM ('admin','user');
    CREATE TABLE public.user_roles(user_id uuid,role public.app_role);
    INSERT INTO public.user_roles VALUES ('${admin}','admin'),('${member}','user');`);
  await db.exec(readFileSync("drizzle/migrations/0014_restrict_has_role_lookups.sql", "utf8"));
  await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;");
  await db.exec(readFileSync("drizzle/migrations/0017_normalize_authorized_role_checks.sql", "utf8"));
});
afterAll(async () => { await db.close(); });
async function caller(id: string, role: string) {
  await db.query("SELECT set_config('request.jwt.claims',$1,false),set_config('request.jwt.claim.sub',$2,false),set_config('request.jwt.claim.role',$3,false)", [JSON.stringify({ sub: id, role }), id, role]);
}
const lookup = async (id: string, role: string) => (await db.query<{ allowed: boolean }>("SELECT public.has_role($1,$2::public.app_role) AS allowed", [id, role])).rows[0].allowed;
it("anonymous visitors cannot discover another account's administrator role", async () => {
  await caller("", "anon"); expect(await lookup(admin, "admin")).toBe(false); expect(await lookup(member, "admin")).toBe(false);
});
it("ordinary members may check themselves but not another account", async () => {
  await caller(member, "authenticated"); expect(await lookup(member, "user")).toBe(true); expect(await lookup(admin, "admin")).toBe(false);
});
it("verified administrators may check other accounts", async () => {
  await caller(admin, "authenticated"); expect(await lookup(member, "user")).toBe(true);
});
it("trusted backend services may check administrator status", async () => {
  await caller("", "service_role"); expect(await lookup(admin, "admin")).toBe(true);
});