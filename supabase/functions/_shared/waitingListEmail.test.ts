// Offline dispatch tests. No network permission, live credentials or real recipients.
import { assert, assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { fulfillCheckout } from "./fulfillCheckout.ts";
import { verifyAccessToken } from "./guidebookAccess.ts";
import { GUIDEBOOK_EMAIL_SUBJECT, GUIDEBOOK_RESOURCE_ID, sendGuidebookConfirmation, waitingListEmail } from "./guidebookEmail.ts";
import { LISTEN_PATH, WAITING_LIST_ID, waitingListOrigin, waitingListTestInbox } from "./waitingList.ts";

const origin = "https://sandbox.example.invalid";
const testInbox = "owner@example.invalid";
const guestEmail = "guest@example.invalid";
const memberEmail = "member@example.invalid";
const memberId = "12345678-1111-4444-9999-111111111111";
const orderId = "98765432-1111-4444-9999-111111111111";
const productId = "77777777-1111-4444-9999-111111111111";
type Row = Record<string, unknown>;
type Mail = { to: string[]; subject: string; text: string; html: string };
type Delivery = { message: Mail; idempotency: string | null };

// Keep row snapshots separate so competing claims must match the current database state.
function database(resourceId: string) {
  const logs: Row[] = [];
  const purchases: Row[] = [];
  const product = { id: productId, resource_id: resourceId, price: 1599, currency: "USD", stripe_price_id: "price_fixture" };
  const admin = {
    auth: { admin: { getUserById(id: string) {
      assertEquals(id, memberId);
      return { data: { user: { email: memberEmail } } };
    } } },
    from(table: string) {
      const rows: Row[] = table === "products" ? [product] : purchases;
      const filters: ((row: Row) => boolean)[] = [];
      const match = () => rows.find((row) => filters.every((f) => f(row)));
      let patch: Row | undefined;
      function write() {
        const row = match();
        if (row && patch) Object.assign(row, patch);
        return { data: row ? [{ id: row.id }] : [] };
      }
      const q = {
        eq(key: string, value: unknown) {
          filters.push((row) => row[key] === value);
          return q;
        },
        is(key: string, value: null) { return q.eq(key, value); },
        or(expr: string) {
          const pairs = expr.split(",").map((part) => part.split(".eq."));
          filters.push((row) => pairs.some(([key, val]) => row[key] === val));
          return q;
        },
        limit: () => q,
        select: () => patch ? write() : q,
        maybeSingle() {
          const row = match();
          return { data: row ? { ...row } : null };
        },
        insert(row: Row) {
          if (table === "email_send_log") { logs.push(row); return { error: null }; }
          assertEquals(table, "purchases");
          purchases.push({ id: orderId, access_status: "active", access_token_version: 1,
            confirmation_email_status: "pending", confirmation_email_claimed_at: null,
            confirmation_email_attempts: 0, ...row });
          return q;
        },
        update(changes: Row) { patch = changes; return q; },
        then(resolve: (result: ReturnType<typeof write>) => void) { resolve(write()); },
      };
      return q;
    },
  };
  return { admin, logs, purchases };
}

async function withProvider(run: (calls: Delivery[]) => Promise<void>, failFirst = false, simulateLive = false) {
  const env: Record<string, string> = {
    STRIPE_SECRET_KEY: "sk_test_fixture",
    WAITING_LIST_TEST_ORIGIN: origin,
    WAITING_LIST_TEST_INBOX: testInbox,
    GUIDEBOOK_ACCESS_SECRET: "local-fixture-only",
    LOVABLE_API_KEY: "local-fixture",
    RESEND_API_KEY: "local-fixture",
  };
  if (simulateLive) {
    env.STRIPE_SECRET_KEY = "sk_live_fixture";
    delete env.WAITING_LIST_TEST_ORIGIN;
    delete env.WAITING_LIST_TEST_INBOX;
  }
  const get = Deno.env.get;
  const fetch = globalThis.fetch;
  const calls: Delivery[] = [];
  try {
    Deno.env.get = (name: string) => env[name];
    globalThis.fetch = async (url, init) => {
      assertEquals(String(url), "https://connector-gateway.lovable.dev/resend/emails");
      assertEquals(init?.method, "POST");
      calls.push({ message: JSON.parse(String(init?.body)), idempotency: new Headers(init?.headers).get("Idempotency-Key") });
      return failFirst && calls.length === 1 ? Response.json({ name: "unavailable" }, { status: 503 }) : Response.json({ id: "fixture" });
    };
    await run(calls);
  } finally {
    globalThis.fetch = fetch;
    Deno.env.get = get;
  }
}

function checkout(resourceId: string, member = false) {
  return {
    id: "cs_test_fixture", payment_intent: "pi_fixture", mode: "payment", status: "complete",
    payment_status: "paid", amount_total: 1599, amount_subtotal: 1599, currency: "usd",
    metadata: { resource_id: resourceId, product_id: productId, ...(member ? { user_id: memberId } : { guest: "true" }) },
    customer_details: { email: guestEmail },
    line_items: { data: [{ quantity: 1, price: { id: "price_fixture" } }] },
  } as unknown as Parameters<typeof fulfillCheckout>[1];
}

for (const member of [false, true]) {
  Deno.test(`audio guide dispatch for ${member ? "member" : "guest"} sends once on checkout replay`, () =>
    withProvider(async (calls) => {
      const { admin, logs, purchases } = database(WAITING_LIST_ID);
      const session = checkout(WAITING_LIST_ID, member);
      const r = await fulfillCheckout(admin, session);
      assert(r.kind === "ok" && r.recordedNow);
      const replay = await fulfillCheckout(admin, session);
      assert(replay.kind === "ok" && !replay.recordedNow);
      assertEquals(await sendGuidebookConfirmation(admin, orderId), "skipped");
      assertEquals(purchases[0].confirmation_email_status, "accepted");
      assertEquals(purchases[0].confirmation_email_attempts, 1);
      assertEquals(calls.length, 1);
      assertEquals(logs.map((row) => row.template_name), ["waiting-list-confirmation"]);
      const { message, idempotency } = calls[0];
      assertEquals(idempotency, "guidebook-confirm-" + orderId + "-v1");
      assertEquals(message.to, [testInbox]);
      assertEquals(logs[0].recipient_email, testInbox);
      assertEquals(message.subject, "Your audio guide is ready");
      assert(message.html.includes(`src="${origin}/email-assets/waiting-list-logo.png"`));
      assert(message.html.includes('alt="Empowered DLD"'));
      assert(message.html.includes("background-color:#fffaf4"));
      assert(message.html.includes("max-width:100%"));
      const links = [...message.html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
      assertEquals(links.length, 1);
      assert(message.html.includes("Open my guide") && message.text.includes(links[0]));
      assertEquals(links[0].split("#")[0], origin + LISTEN_PATH);
      if (member) {
        assertEquals(links[0], origin + LISTEN_PATH);
        assert(!message.text.includes("#t="));
      } else {
        const pass = new URLSearchParams(new URL(links[0]).hash.slice(1)).get("t");
        assertEquals(await verifyAccessToken(pass), { purchaseId: orderId, version: 1 });
      }
    }));
}

Deno.test("sandbox mail requires one fixed, private destination and a staging origin", () => {
  for (const key of ["sk_test_fixture", "rk_test_fixture"]) {
    assertEquals(waitingListTestInbox(key, testInbox), testInbox);
    for (const addr of ["", "invalid", "a@a.invalid,b@b.invalid", "a@a.invalid\r\nBcc:b@b.invalid", "<a@a.invalid>"]) {
      assertThrows(() => waitingListTestInbox(key, addr));
    }
    assertThrows(() => waitingListOrigin("https://www.empowereddld.com.", key));
  }
  assertThrows(() => waitingListTestInbox("unknown", testInbox));
});

Deno.test("live deliveries cannot be diverted into a sandbox inbox", () => {
  for (const key of ["sk_live_fixture", "rk_live_fixture"]) {
    assertEquals(waitingListTestInbox(key, ""), undefined);
    assertThrows(() => waitingListTestInbox(key, testInbox));
  }
});

Deno.test("simulated live delivery still uses the verified guest or member", () =>
  withProvider(async (calls) => {
    for (const member of [false, true]) {
      const { admin } = database(WAITING_LIST_ID);
      const session = { ...checkout(WAITING_LIST_ID, member), livemode: true };
      await fulfillCheckout(admin, session);
    }
    assertEquals(calls.map(({ message }) => message.to), [[guestEmail], [memberEmail]]);
    for (const { message } of calls) {
      assert(message.html.includes("https://www.empowereddld.com" + LISTEN_PATH));
      assert(message.html.includes('src="https://www.empowereddld.com/email-assets/waiting-list-logo.png"'));
      assert(!message.html.includes(origin));
    }
  }, false, true));

Deno.test("the logo uses the configured origin and escapes HTML attribute values", () => {
  const preview = waitingListEmail(undefined, 'https://example.invalid/" onerror="unexpected');
  assert(!preview.html.includes('" onerror="'));
  assert(preview.html.includes('&quot; onerror=&quot;unexpected/email-assets/waiting-list-logo.png'));
});

Deno.test("an audio mail failure allows one retry with the same provider key even with competing attempts", () =>
  withProvider(async (calls) => {
    const { admin, logs, purchases } = database(WAITING_LIST_ID);
    await fulfillCheckout(admin, checkout(WAITING_LIST_ID));
    assertEquals(purchases[0].confirmation_email_status, "failed");
    assertEquals(logs.length, 0);
    const results = await Promise.all([sendGuidebookConfirmation(admin, orderId), sendGuidebookConfirmation(admin, orderId)]);
    assertEquals(results.sort(), ["accepted", "skipped"]);
    assertEquals(calls.length, 2);
    assertEquals(calls[1], calls[0]);
    assertEquals(logs.length, 1);
    assertEquals(purchases[0].confirmation_email_attempts, 2);
  }, true));

Deno.test("original guest guidebook still sends its own email and download link", () =>
  withProvider(async (calls) => {
    const { admin, logs } = database(GUIDEBOOK_RESOURCE_ID);
    await fulfillCheckout(admin, checkout(GUIDEBOOK_RESOURCE_ID));
    assertEquals(calls.length, 1);
    assertEquals(calls[0].message.subject, GUIDEBOOK_EMAIL_SUBJECT);
    assertEquals(calls[0].message.to, [guestEmail]);
    assert(calls[0].message.html.includes("/shop/guidebook-access#t="));
    assert(!calls[0].message.html.includes(LISTEN_PATH));
    assert(!calls[0].message.html.includes("/email-assets/empowered-dld.png"));
    assert(!calls[0].message.html.includes("/email-assets/waiting-list-logo.png"));
    assertEquals(logs[0].template_name, "guidebook-confirmation");
  }));
