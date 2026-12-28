// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";

const db = new PGlite();

beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE public.storybuilders_waitlist(
      name text, email_verified boolean, deleted_at timestamptz, created_at timestamptz
    );
    ALTER TABLE public.storybuilders_waitlist ENABLE ROW LEVEL SECURITY;
    GRANT SELECT ON public.storybuilders_waitlist TO anon;
    INSERT INTO public.storybuilders_waitlist(name, email_verified, deleted_at, created_at) VALUES
      ('Amy Nicholson', true, NULL, '2026-01-01'),
      ('Sally Lloyd Davies', true, NULL, '2026-01-02'),
      ('Lyndsey', true, NULL, '2026-01-03'),
      ('  Sarah   Devereaux ', true, NULL, '2026-01-04'),
      ('Unconfirmed Person', false, NULL, '2026-01-05'),
      ('Removed Person', true, now(), '2026-01-06');`);
  await db.exec(readFileSync("drizzle/migrations/0028_early_supporters_names.sql", "utf8"));
  await db.exec("SET ROLE anon");
});

afterAll(async () => {
  await db.close();
});

it("shows each member as first name plus last initial, in join order", async () => {
  const { rows } = await db.query<{ names: string[] }>(
    "SELECT public.get_early_supporters_names() AS names",
  );
  expect(rows[0].names).toEqual(["Amy N.", "Sally D.", "Lyndsey", "Sarah D."]);
});

it("never leaks a full surname to visitors", async () => {
  const { rows } = await db.query<{ names: string[] }>(
    "SELECT public.get_early_supporters_names() AS names",
  );
  const names = rows[0].names;
  expect(names.some((n) => n.includes("Nicholson"))).toBe(false);
  expect(names.some((n) => n.includes("Davies"))).toBe(false);
  expect(names.some((n) => n.includes("Devereaux"))).toBe(false);
});

it("leaves out members who are unconfirmed or removed", async () => {
  const { rows } = await db.query<{ names: string[] }>(
    "SELECT public.get_early_supporters_names() AS names",
  );
  expect(rows[0].names).toHaveLength(4);
});
