// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, expect, it } from "vitest";

const db = new PGlite();
beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE public.email_send_log(recipient_email text, template_name text, status text);
    INSERT INTO public.email_send_log VALUES ('Old@Example.invalid','newsletter_welcome','sent');`);
  await db.exec(readFileSync("drizzle/migrations/0015_newsletter_welcome_delivery.sql", "utf8"));
});
afterAll(async () => { await db.close(); });
const claim = async (email: string) => (await db.query<{ claimed: boolean }>("SELECT public.claim_newsletter_welcome($1) AS claimed", [email])).rows[0].claimed;

it("previous welcome history is preserved and cannot send again", async () => {
  expect(await claim(" old@example.invalid ")).toBe(false);
});
it("a first-time subscriber claims once and concurrent requests cannot repeat", async () => {
  expect(await Promise.all([claim("new@example.invalid"), claim("NEW@example.invalid")])).toEqual([true, false]);
});
it("a confirmed send failure can retry but uncertain in-progress sends cannot", async () => {
  expect(await claim("retry@example.invalid")).toBe(true);
  expect(await claim("retry@example.invalid")).toBe(false);
  await db.query("UPDATE public.newsletter_welcome_delivery SET state='failed' WHERE email=$1", ["retry@example.invalid"]);
  expect(await claim("retry@example.invalid")).toBe(true);
  await db.query("UPDATE public.newsletter_welcome_delivery SET state='sent' WHERE email=$1", ["retry@example.invalid"]);
  expect(await claim("retry@example.invalid")).toBe(false);
});
it("only the email service can claim or read welcome records", async () => {
  const { rows } = await db.query(`SELECT has_function_privilege('anon','public.claim_newsletter_welcome(text)','EXECUTE') AS visitor,
    has_function_privilege('authenticated','public.claim_newsletter_welcome(text)','EXECUTE') AS member,
    has_function_privilege('service_role','public.claim_newsletter_welcome(text)','EXECUTE') AS service,
    has_table_privilege('anon','public.newsletter_welcome_delivery','SELECT') AS readable`);
  expect(rows).toEqual([{ visitor: false, member: false, service: true, readable: false }]);
});