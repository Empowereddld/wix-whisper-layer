import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler as resend } from "../resend-verification-waitlist/index.ts";
import { handler as click } from "../track-referral-click/index.ts";

const request = (body: unknown) => new Request("https://example.invalid", {
  method: "POST", headers: { "cf-connecting-ip": "synthetic-network" }, body: JSON.stringify(body),
});

// In-memory transaction claim mirrors the live serialized allowance interface.
function fakeAdmin(options: { error?: boolean; tokenError?: boolean } = {}) {
  const history = new Map<string, number>();
  const claims: any[][] = [];
  let reads = 0, awards = 0, inserts = 0;
  return {
    claims, counts: () => ({ reads, awards, inserts }),
    async rpc(name: string, args: any) {
      if (name === "get_storypros_campaign_status") return { data: { closed: false }, error: null };
      if (name === "record_referral_click") { awards++; return { data: [{ success: true, awarded: true }], error: null }; }
      const limits = args.p_limits;
      claims.push(limits);
      if (options.error) return { data: true, error: { message: "unavailable" } };
      if (limits.some((l: any) => (history.get(l.bucket + l.key_hash) ?? 0) >= l.max)) return { data: false, error: null };
      for (const l of limits) history.set(l.bucket + l.key_hash, (history.get(l.bucket + l.key_hash) ?? 0) + 1);
      return { data: true, error: null };
    },
    from(table: string) {
      const q: any = {
        select: () => q, eq: () => q, ilike: () => q,
        maybeSingle: async () => { reads++; return { data: { id: "synthetic-member", email: "stored@example.invalid", name: "Élodie", email_verified: false, verification_sent_at: null } }; },
        insert: async () => { inserts++; return { error: options.tokenError ? { message: "unavailable" } : null }; },
        update: () => q, then: (resolve: any) => resolve({ error: null }),
      };
      return q;
    },
  };
}

Deno.test("verification sends at most once for simultaneous typed-address requests", async () => {
  const admin = fakeAdmin(); const sent: any[] = [];
  const send: typeof fetch = async (_url, init) => { sent.push(JSON.parse(String(init?.body))); return new Response("ok"); };
  const responses = await Promise.all(Array.from({ length: 8 }, () => resend(request({ email: "stored@example.invalid", to: "other@example.invalid" }), { admin, send })));
  assert(responses.every(r => r.status === 200));
  assertEquals(sent.length, 1); assertEquals(sent[0].to, "stored@example.invalid");
  const memberClaim = admin.claims.find(l => l.some((a: any) => a.bucket === "resend-verification:member"));
  assert(memberClaim);
  assertEquals(memberClaim.map((l: any) => [l.bucket, l.max, l.window_min]), [["resend-verification:member", 4, 1440], ["resend-verification:cooldown", 1, 15]]);
});

Deno.test("verification limiter failures deny lookup and delivery", async () => {
  const admin = fakeAdmin({ error: true }); let sends = 0;
  const r = await resend(request({ email: "stored@example.invalid" }), { admin, send: async () => { sends++; return new Response("ok"); } });
  assertEquals(r.status, 200); assertEquals(admin.counts().reads, 0); assertEquals(sends, 0);
});

Deno.test("failed verification token persistence cannot dispatch a broken link", async () => {
  const admin = fakeAdmin({ tokenError: true }); let sends = 0;
  await resend(request({ email: "stored@example.invalid" }), { admin, send: async () => { sends++; return new Response("ok"); } });
  assertEquals(admin.counts().inserts, 1); assertEquals(sends, 0);
});

Deno.test("parallel referral clicks can credit at most three different members per network", async () => {
  const admin = fakeAdmin();
  await Promise.all(Array.from({ length: 10 }, (_, i) => click(request({ referral_code: `SYNTHETIC${i}` }), admin)));
  assertEquals(admin.counts().awards, 3);
  assertEquals(admin.claims[0].map((l: any) => [l.bucket, l.max, l.window_min]), [["referral-click:ip", 20, 60], ["referral-click:ip-code", 1, 1440], ["referral-click:ip-members", 3, 1440]]);
});

Deno.test("parallel repeats credit a referral member only once per network", async () => {
  const admin = fakeAdmin();
  await Promise.all(Array.from({ length: 8 }, () => click(request({ referral_code: "SYNTHETIC" }), admin)));
  assertEquals(admin.counts().awards, 1);
});

Deno.test("referral limit failures never reach the earning function", async () => {
  const admin = fakeAdmin({ error: true });
  const response = await click(request({ referral_code: "SYNTHETIC" }), admin);
  assertEquals((await response.json()).awarded, false); assertEquals(admin.counts().awards, 0);
});

Deno.test("referral earning keeps the original three-point value and fifteen-point daily cap", async () => {
  let earning: any;
  const admin = fakeAdmin(); const rpc = admin.rpc.bind(admin);
  admin.rpc = async (name, args) => { if (name === "get_storypros_campaign_status") return { data: { closed: false }, error: null };
      if (name === "record_referral_click") earning = args; return rpc(name, args); };
  await click(request({ referral_code: "SYNTHETIC" }), admin);
  assertEquals(earning.p_points, 3); assertEquals(earning.p_daily_cap, 15);
});