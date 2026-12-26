// Offline only: fake credentials and dependencies; no network or live data.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handleRequest } from "./index.ts";

const CRON = crypto.randomUUID();
const SERVICE = crypto.randomUUID();
Deno.env.set("CRON_SECRET", CRON);
Deno.env.set("SUPABASE_URL", "https://backend.invalid");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", SERVICE);

function fakeDeps() {
  let clients = 0;
  let providerCalls = 0;
  return {
    deps: {
      createClient: () => {
        clients++;
        throw new Error("probe must not create a database client");
      },
      fetch: (() => {
        providerCalls++;
        throw new Error("probe must not contact the provider");
      }) as typeof fetch,
    },
    counts: () => [clients, providerCalls],
  };
}

function probeRequest(to: string, headers: Record<string, string>) {
  return new Request("https://backend.invalid/functions/v1/send-waitlist-email", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ template: "__healthcheck_probe__", to }),
  });
}

Deno.test("privileged probe returns without provider, campaign, logging or database work", async () => {
  const cases: Array<[string, Record<string, string>]> = [
    ["probe@example.invalid", { "x-cron-secret": CRON }],
    ["recipient-does-not-matter", { authorization: `Bearer ${SERVICE}` }],
  ];
  for (const [to, headers] of cases) {
    const fake = fakeDeps();
    const res = await handleRequest(probeRequest(to, headers), fake.deps);
    assertEquals(res.status, 200);
    assertEquals(await res.json(), { success: true, probe: true, sent: false });
    assertEquals(fake.counts(), [0, 0]);
  }
});

Deno.test("unprivileged probe is rejected without provider or database work", async () => {
  const cases: Record<string, string>[] = [{}, { "x-cron-secret": "wrong" }, { authorization: "Bearer wrong" }];
  for (const headers of cases) {
    const fake = fakeDeps();
    const res = await handleRequest(probeRequest("probe@example.invalid", headers), fake.deps);
    assertEquals(res.status, 403);
    assertEquals(await res.json(), { error: "Forbidden: template requires privileged caller" });
    assertEquals(fake.counts(), [0, 0]);
  }
});

Deno.test("probe still requires the existing required inputs", async () => {
  const fake = fakeDeps();
  const res = await handleRequest(new Request("https://backend.invalid/functions/v1/send-waitlist-email", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-cron-secret": CRON },
    body: JSON.stringify({ template: "__healthcheck_probe__" }),
  }), fake.deps);
  assertEquals(res.status, 400);
  assertEquals(await res.json(), { error: "template and to are required" });
  assertEquals(fake.counts(), [0, 0]);
});
