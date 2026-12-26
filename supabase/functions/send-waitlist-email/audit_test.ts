// Offline only: fake recipients, database, fetch and credentials. Run without network permission.
import { assert, assertEquals, assertNotEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handleRequest } from "./index.ts";
import { accepted, createSendAudit, failed, PROBE_NAME, UNKNOWN_TEMPLATE } from "./auditLog.ts";

const CRON = crypto.randomUUID();
const FAKE = { RESEND_API_KEY: crypto.randomUUID(), LOVABLE_API_KEY: crypto.randomUUID(), STORYPROS_DASHBOARD_SECRET: crypto.randomUUID() };
Deno.env.set("CRON_SECRET", CRON);
Deno.env.set("SUPABASE_URL", "https://backend.invalid");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", crypto.randomUUID());
for (const [k, v] of Object.entries(FAKE)) Deno.env.set(k, v);
// Any real network attempt fails loudly.
globalThis.fetch = () => { throw new Error("network is not allowed in tests"); };

const TO = "person@example.invalid";
type LogMode = "ok" | "error" | "throw" | "reject" | "hang";
interface DbOpts { log?: LogMode; campaign?: unknown; suppressed?: boolean; member?: unknown; memberError?: boolean }

function fakeDb(o: DbOpts = {}) {
  const rows: any[] = [];
  let created = 0;
  const client = {
    rpc: async () => ({ data: o.campaign === undefined ? { closed: false, registration_closed: false } : o.campaign, error: null }),
    from(table: string) {
      if (table === "email_send_log") {
        return {
          insert(row: any) {
            if (o.log === "throw") throw new Error("boom");
            if (o.log === "reject") return Promise.reject(new Error("boom"));
            if (o.log === "hang") return { abortSignal: () => new Promise(() => {}) };
            if (o.log === "error") return Promise.resolve({ error: { code: "42501", message: "denied for " + row.recipient_email } });
            rows.push(structuredClone(row));
            return Promise.resolve({ error: null });
          },
        };
      }
      const q: any = {
        select: () => q, eq: () => q, is: () => q,
        maybeSingle: async () => table === "suppressed_emails"
          ? { data: o.suppressed ? { email: TO, reason: "bounce" } : null, error: null }
          : { data: o.member ?? null, error: o.memberError ? { code: "X" } : null },
      };
      return q;
    },
  };
  return { rows, client, createClient: () => { created++; return client; }, get created() { return created; } };
}

function fakeFetch(make: () => Response | Promise<Response>) {
  const calls: any[] = [];
  const fn = ((url: any, init: any) => { calls.push({ url: String(url), init }); return Promise.resolve().then(make); }) as typeof fetch;
  return { calls, fn };
}
const ok = (body: unknown = { id: "prov_abc-123" }) => () => new Response(JSON.stringify(body), { status: 200 });

function request(body: unknown, headers: Record<string, string> = { "x-cron-secret": CRON }, method = "POST") {
  return new Request("https://backend.invalid/functions/v1/send-waitlist-email", {
    method, headers: { "Content-Type": "application/json", ...headers },
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
}
const PAYLOAD = { template: "dashboard_recovery", to: TO, data: { name: "Private Person", dashboard_url: "https://example.invalid/secret-link" } };
const audit = { softTimeoutMs: 200, hardTimeoutMs: 400, waitUntil: null };

async function run(db: ReturnType<typeof fakeDb>, f: ReturnType<typeof fakeFetch>, body: unknown = PAYLOAD, headers?: Record<string, string>, method?: string) {
  const res = await handleRequest(request(body, headers, method), { createClient: db.createClient, fetch: f.fn, audit });
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* empty body */ }
  return { status: res.status, json };
}

Deno.test("accepted send: started row, then one linked sent row, response unchanged", async () => {
  const db = fakeDb(), f = fakeFetch(ok());
  const r = await run(db, f);
  assertEquals(r.status, 200);
  assertEquals(r.json, { success: true, resend_id: "prov_abc-123", template: "dashboard_recovery", to: TO });
  assertEquals(f.calls.length, 1);
  assertEquals(db.rows.map((x) => [x.status, x.metadata.phase, x.metadata.outcome]), [
    ["pending", "started", "started"], ["sent", "terminal", "provider_accepted"],
  ]);
  const [a, b] = db.rows;
  assert(/^storypros:[0-9a-f-]{36}$/.test(a.message_id));
  assertEquals(a.message_id, b.message_id);
  assertEquals(b.metadata.attempt_id, b.message_id);
  assertNotEquals(b.message_id, "prov_abc-123");
  assertEquals(b.metadata.provider_message_id, "prov_abc-123");
  assertEquals(a.metadata.provider_message_id, undefined);
  assertEquals(b.metadata.source, "storypros_waitlist");
  assertEquals(b.template_name, "dashboard_recovery");
  assert(Number.isInteger(b.metadata.elapsed_ms) && b.metadata.elapsed_ms >= 0);
  assert(!Number.isNaN(Date.parse(b.metadata.event_at)));
});

Deno.test("rows hold only the normalized recipient and safe metadata", async () => {
  const db = fakeDb(), f = fakeFetch(ok());
  await run(db, f, { ...PAYLOAD, to: "  Person@Example.INVALID " });
  const sentBody = JSON.parse(f.calls[0].init.body);
  assertEquals(sentBody.to, "  Person@Example.INVALID "); // provider request untouched
  const allowedCols = ["message_id", "metadata", "recipient_email", "status", "template_name"];
  const allowedMeta = new Set(["source", "phase", "outcome", "requested_template", "effective_template", "attempt_id",
    "event_at", "elapsed_ms", "reason", "http_status", "provider_message_id"]);
  for (const row of db.rows) {
    assertEquals(Object.keys(row).sort(), allowedCols);
    assertEquals(row.recipient_email, TO);
    for (const k of Object.keys(row.metadata)) assert(allowedMeta.has(k), k);
    const dump = JSON.stringify({ ...row, recipient_email: "" });
    for (const secret of [TO, "Private Person", "secret-link", sentBody.subject, CRON, ...Object.values(FAKE)]) {
      assert(!dump.includes(secret), "leaked value in audit row");
    }
  }
});

Deno.test("repeated identical requests are distinguishable and each dispatches once", async () => {
  const db = fakeDb(), f = fakeFetch(ok());
  await run(db, f); await run(db, f);
  assertEquals(f.calls.length, 2);
  const ids = new Set(db.rows.map((x) => x.message_id));
  assertEquals(ids.size, 2);
  for (const id of ids) assertEquals(db.rows.filter((x) => x.message_id === id).map((x) => x.status), ["pending", "sent"]);
});

Deno.test("definitive provider rejection is failed, without the provider's text", async () => {
  const db = fakeDb(), f = fakeFetch(() => new Response(`{"message":"bad address ${TO}"}`, { status: 422, statusText: "Unprocessable" }));
  const r = await run(db, f);
  assertEquals(r.status, 500);
  assertEquals(r.json, { error: "Resend API failed: Unprocessable" });
  assertEquals(f.calls.length, 1);
  const last = db.rows.at(-1);
  assertEquals([last.status, last.metadata.outcome, last.metadata.reason, last.metadata.http_status], ["failed", "failed", "provider_rejected", 422]);
  assert(!JSON.stringify(last.metadata).includes("bad address"));
  assertEquals(db.rows.length, 2);
});

Deno.test("provider 5xx stays unresolved, never failed or sent", async () => {
  const db = fakeDb(), f = fakeFetch(() => new Response("oops", { status: 503, statusText: "Unavailable" }));
  const r = await run(db, f);
  assertEquals(r.status, 500);
  assertEquals(f.calls.length, 1);
  const last = db.rows.at(-1);
  assertEquals([last.status, last.metadata.outcome, last.metadata.reason, last.metadata.http_status], ["pending", "unknown", "provider_server_error", 503]);
});

Deno.test("timeout and transport failure stay unresolved with no repeat dispatch", async () => {
  for (const [err, reason] of [[new DOMException("t", "TimeoutError"), "transport_timeout"], [new TypeError("reset"), "transport_error"]] as const) {
    const db = fakeDb(), f = fakeFetch(() => { throw err; });
    const r = await run(db, f);
    assertEquals(r.status, 500);
    assertEquals(f.calls.length, 1);
    assertEquals(db.rows.map((x) => [x.status, x.metadata.outcome]), [["pending", "started"], ["pending", "unknown"]]);
    assertEquals(db.rows[1].metadata.reason, reason);
  }
});

Deno.test("success without a usable ID or with a malformed body is unknown, not sent", async () => {
  let db = fakeDb(), f = fakeFetch(ok({}));
  let r = await run(db, f);
  assertEquals(r.status, 200);
  assertEquals(r.json.success, true);
  assertEquals([db.rows[1].status, db.rows[1].metadata.reason], ["pending", "missing_provider_id"]);

  db = fakeDb(); f = fakeFetch(ok({ id: "bad id <script>" }));
  await run(db, f);
  assertEquals([db.rows[1].status, db.rows[1].metadata.reason], ["pending", "missing_provider_id"]);
  assertEquals(db.rows[1].metadata.provider_message_id, undefined);

  db = fakeDb(); f = fakeFetch(() => new Response("not json", { status: 200 }));
  r = await run(db, f);
  assertEquals(r.status, 500);
  assertEquals([db.rows[1].status, db.rows[1].metadata.reason], ["pending", "malformed_success"]);
  assertEquals(db.rows.filter((x) => x.status === "sent").length, 0);
});

Deno.test("suppression list: one suppressed row, no provider call", async () => {
  const db = fakeDb({ suppressed: true }), f = fakeFetch(ok());
  const r = await run(db, f);
  assertEquals(r.json, { success: true, suppressed: true, reason: "bounce" });
  assertEquals(f.calls.length, 0);
  assertEquals(db.rows.length, 1);
  assertEquals([db.rows[0].status, db.rows[0].metadata.phase, db.rows[0].metadata.reason], ["suppressed", "terminal", "suppression_list"]);
});

Deno.test("closed-campaign suppression and template mapping are recorded", async () => {
  const closed = { closed: true, registration_closed: true, closed_at: "2026-01-01T00:00:00Z", verification_grace_ends_at: "2026-01-15T00:00:00Z" };
  let db = fakeDb({ campaign: closed }), f = fakeFetch(ok());
  let r = await run(db, f, { template: "nudge", to: TO });
  assertEquals(r.json, { success: true, suppressed: true, reason: "founding_campaign_closed" });
  assertEquals([f.calls.length, db.rows.length, db.rows[0].status, db.rows[0].metadata.reason], [0, 1, "suppressed", "founding_campaign_closed"]);

  db = fakeDb({ campaign: closed }); f = fakeFetch(ok());
  r = await run(db, f, { template: "verification_reminder_1", to: TO });
  assertEquals(r.json.reason, "verification_not_eligible_for_grace");
  assertEquals([f.calls.length, db.rows[0].status, db.rows[0].metadata.reason], [0, "suppressed", "verification_not_eligible_for_grace"]);

  db = fakeDb({ campaign: closed, memberError: true }); f = fakeFetch(ok());
  r = await run(db, f, { template: "verification", to: TO });
  assertEquals(r.status, 503);
  assertEquals([f.calls.length, db.rows[0].status, db.rows[0].metadata.reason], [0, "failed", "verification_lookup_unavailable"]);

  db = fakeDb({ campaign: closed }); f = fakeFetch(ok());
  r = await run(db, f, { template: "welcome", to: TO, data: { name: "P" } });
  assertEquals(r.json.template, "founding_campaign_closed_welcome");
  for (const row of db.rows) {
    assertEquals([row.metadata.requested_template, row.metadata.effective_template, row.template_name],
      ["welcome", "founding_campaign_closed_welcome", "founding_campaign_closed_welcome"]);
  }
  assertEquals(db.rows.at(-1).status, "sent");
});

Deno.test("pre-send failures are failed with no provider call", async () => {
  let db = fakeDb({ campaign: null }), f = fakeFetch(ok());
  let r = await run(db, f, { template: "welcome", to: TO });
  assertEquals([r.status, r.json.reason], [503, "campaign_status_unavailable"]);
  assertEquals([f.calls.length, db.rows.length, db.rows[0].status, db.rows[0].metadata.reason], [0, 1, "failed", "campaign_status_unavailable"]);

  const key = Deno.env.get("RESEND_API_KEY")!;
  Deno.env.delete("RESEND_API_KEY");
  try {
    db = fakeDb(); f = fakeFetch(ok());
    r = await run(db, f);
    assertEquals([r.status, r.json.error], [500, "RESEND_API_KEY not configured"]);
    assertEquals([f.calls.length, db.rows.length, db.rows[0].status, db.rows[0].metadata.reason], [0, 1, "failed", "provider_not_configured"]);
  } finally { Deno.env.set("RESEND_API_KEY", key); }
});

Deno.test("OPTIONS, invalid and unauthorized requests write nothing and send nothing", async () => {
  const db = fakeDb(), f = fakeFetch(ok());
  assertEquals((await run(db, f, null, {}, "OPTIONS")).status, 200);
  assertEquals((await run(db, f, { template: "welcome" })).status, 400);
  assertEquals((await run(db, f, { to: TO })).status, 400);
  assertEquals((await run(db, f, PAYLOAD, {})).status, 403);
  assertEquals((await run(db, f, PAYLOAD, { "x-cron-secret": "wrong" })).status, 403);
  assertEquals([db.rows.length, f.calls.length, db.created], [0, 0, 0]);
});

Deno.test("unknown templates use the fixed fallback; the healthcheck probe is labelled internal", async () => {
  let db = fakeDb(), f = fakeFetch(ok());
  await run(db, f, { template: "x'; drop <b>" + TO, to: TO });
  for (const row of db.rows) {
    assertEquals([row.template_name, row.metadata.requested_template, row.metadata.source], [UNKNOWN_TEMPLATE, UNKNOWN_TEMPLATE, "storypros_waitlist"]);
  }
  db = fakeDb(); f = fakeFetch(ok());
  const r = await run(db, f, { template: "__healthcheck_probe__", to: "probe@example.invalid" });
  assertEquals([r.status, r.json.success, r.json.template, f.calls.length], [200, true, "__healthcheck_probe__", 1]); // probe behaviour unchanged
  for (const row of db.rows) {
    assertEquals([row.template_name, row.metadata.source, row.metadata.effective_template], [PROBE_NAME, PROBE_NAME, PROBE_NAME]);
  }
});

Deno.test("database errors, throws and rejections never change the send or the response", async () => {
  for (const log of ["error", "throw", "reject"] as LogMode[]) {
    const db = fakeDb({ log }), f = fakeFetch(ok());
    const r = await run(db, f);
    assertEquals(r.status, 200);
    assertEquals(r.json, { success: true, resend_id: "prov_abc-123", template: "dashboard_recovery", to: TO });
    assertEquals(f.calls.length, 1);
  }
});

Deno.test("a hanging logger is bounded and the accepted send still succeeds once", async () => {
  const db = fakeDb({ log: "hang" }), f = fakeFetch(ok());
  const t0 = Date.now();
  const r = await run(db, f);
  const took = Date.now() - t0;
  assertEquals([r.status, r.json.success, f.calls.length], [200, true, 1]);
  assert(took < 1500, `took ${took}ms`);
  await new Promise((res) => setTimeout(res, 900)); // let abandoned writes hit their hard limit
});

Deno.test("a slow write is handed to waitUntil in order instead of being dropped", async () => {
  const rows: string[] = [];
  const handed: Promise<unknown>[] = [];
  const db = { from: () => ({ insert: (row: any) => new Promise((res) => setTimeout(() => { rows.push(row.metadata.phase); res({ error: null }); }, 60)) }) };
  const a = createSendAudit(db, { requestedTemplate: "welcome", recipient: TO, softTimeoutMs: 10, hardTimeoutMs: 500, waitUntil: (p) => { handed.push(p); } });
  await a.started();
  a.resolve(accepted("prov_1"));
  await a.finish();
  assert(handed.length >= 1);
  await Promise.all(handed);
  assertEquals(rows, ["started", "terminal"]);
});

Deno.test("one final row per invocation; first outcome wins; sent needs a usable ID", async () => {
  const db = fakeDb();
  const a = createSendAudit(db.client, { requestedTemplate: "welcome", recipient: TO, waitUntil: null });
  await a.started(); await a.started();
  a.resolve(accepted("prov_1")); a.resolve(failed("pre_send_error"));
  await a.finish(); await a.finish();
  assertEquals(db.rows.map((x) => x.status), ["pending", "sent"]);

  const db2 = fakeDb();
  const b = createSendAudit(db2.client, { requestedTemplate: "welcome", recipient: TO, waitUntil: null });
  await b.started();
  b.resolve(accepted("")); await b.finish();
  assertEquals([db2.rows[1].status, db2.rows[1].metadata.outcome], ["pending", "unknown"]);

  const db3 = fakeDb();
  const c = createSendAudit(db3.client, { requestedTemplate: "welcome", recipient: 42, waitUntil: null });
  await c.started(); await c.finish();
  assertEquals(db3.rows.length, 0);
});
