// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";

const db = new PGlite();
beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE public.storybuilders_waitlist(name text, email_verified boolean, deleted_at timestamptz);
    ALTER TABLE public.storybuilders_waitlist ENABLE ROW LEVEL SECURITY;
    GRANT SELECT ON public.storybuilders_waitlist TO anon;
    INSERT INTO public.storybuilders_waitlist VALUES
      ('Confirmed A', true, NULL), ('Confirmed B', true, NULL),
      ('Unconfirmed', false, NULL), ('Removed', true, now());`);
  await db.exec(readFileSync("drizzle/migrations/0027_early_supporters_count.sql", "utf8"));
  await db.exec("SET ROLE anon");
});
afterAll(async () => { await db.close(); });

it("gives visitors the number of confirmed, current members only", async () => {
  const { rows } = await db.query<{ n: number }>("SELECT public.get_early_supporters_count() AS n");
  expect(rows[0].n).toBe(2);
});
it("keeps member records themselves hidden from visitors", async () => {
  expect((await db.query("SELECT * FROM public.storybuilders_waitlist")).rows).toHaveLength(0);
});
