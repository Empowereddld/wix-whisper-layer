// Offline integration. Run with --deny-net, --cached-only and imports.json.
// Load the real Edge entry point, capture its registered HTTP handler, exercise
// real Stripe signatures, and intercept every external service.
import Stripe from "https://esm.sh/stripe@18.5.0";
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  LISTEN_PATH,
  WAITING_LIST_ID,
} from "../../functions/_shared/waitingList.ts";
import { verifyAccessToken } from "../../functions/_shared/guidebookAccess.ts";

const product = {
  id: "77777777-1111-4444-9999-111111111111",
  resource_id: WAITING_LIST_ID,
  price: 1599,
  currency: "USD",
  stripe_price_id: "price_fixture",
};
const purchaseId = "88765432-1111-4444-9999-111111111111";
const session = {
  id: "cs_test_signed_fixture",
  payment_intent: "pi_fixture",
  livemode: false,
  mode: "payment",
  status: "complete",
  payment_status: "unpaid",
  amount_total: 1599,
  amount_subtotal: 1599,
  currency: "usd",
  metadata: {
    resource_id: WAITING_LIST_ID,
    product_id: product.id,
    guest: "true",
  },
  customer_details: { email: "checkout@example.invalid" },
  line_items: {
    data: [{ quantity: 1, price: { id: product.stripe_price_id } }],
  },
};
const origin = "https://staging.example.invalid";
const env: Record<string, string> = {
  SUPABASE_URL: "https://database.example.invalid",
  SUPABASE_SERVICE_ROLE_KEY: "offline-fixture",
  STRIPE_SECRET_KEY: "sk_test_fixture",
  STRIPE_WEBHOOK_SECRET: "local-test-secret",
  WAITING_LIST_TEST_ORIGIN: origin,
  WAITING_LIST_TEST_INBOX: "owner@example.invalid",
  GUIDEBOOK_ACCESS_SECRET: "offline-guest-signing-fixture",
  LOVABLE_API_KEY: "local-fixture",
  RESEND_API_KEY: "local-fixture",
};

type Row = Record<string, unknown>;
type Message = {
  to: string[];
  subject: string;
  html: string;
  cc?: string;
  bcc?: string;
};
type Handler = (req: Request) => Promise<Response>;

Deno.test("signed Checkout webhook dispatches a single test guide without a browser return", async (t) => {
  assertEquals((await Deno.permissions.query({ name: "net" })).state, "denied");
  const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion: "2025-08-27.basil",
  });
  const resource = Object.getPrototypeOf(stripe.checkout.sessions);
  const retrieve = resource.retrieve;
  const original = {
    serve: Deno.serve,
    get: Deno.env.get,
    fetch: globalThis.fetch,
  };
  const messages: { body: Message; key: string | null }[] = [];
  const logs: Row[] = [];
  const unexpected: string[] = [];
  let purchase: Row | undefined;
  let reads = 0;
  let handler!: Handler;
  async function dispatch(type: string, tamper = false) {
    // Event fields deliberately disagree with the fetched session. The handler
    // must use the current state retrieved from Stripe.
    const payload = JSON.stringify({
      object: "event",
      id: "evt_fixture",
      type,
      livemode: false,
      data: { object: { id: session.id, payment_status: "paid" } },
    });
    const signature = await stripe.webhooks.generateTestHeaderStringAsync({
      payload,
      secret: env.STRIPE_WEBHOOK_SECRET,
      cryptoProvider: Stripe.createSubtleCryptoProvider(),
    });
    return await handler(
      new Request(origin + "/stripe-webhook", {
        method: "POST",
        headers: { "stripe-signature": signature },
        body: tamper ? payload + " " : payload,
      }),
    );
  }
  try {
    Deno.env.get = (name: string) => env[name];
    Deno.serve = ((fn: Handler) => {
      handler = fn;
    }) as unknown as typeof Deno.serve;
    resource.retrieve = (id: string, options: unknown) => {
      assertEquals(id, session.id);
      assertEquals(options, { expand: ["line_items"] });
      reads++;
      return Promise.resolve(structuredClone(session));
    };
    globalThis.fetch = async (input, init) => {
      const req = new Request(input, init);
      const url = new URL(req.url);
      if (
        req.url === "https://connector-gateway.lovable.dev/resend/emails" &&
        req.method === "POST"
      ) {
        messages.push({
          body: await req.json(),
          key: req.headers.get("idempotency-key"),
        });
        return Response.json({ id: "outbox_fixture" });
      }
      const path = req.method + " " + url.pathname;
      if (url.origin === env.SUPABASE_URL) {
        switch (path) {
          case "GET /rest/v1/products":
            assertEquals(url.searchParams.get("id"), "eq." + product.id);
            assertEquals(
              url.searchParams.get("resource_id"),
              "eq." + WAITING_LIST_ID,
            );
            return Response.json([product]);
          case "GET /rest/v1/purchases":
            return Response.json(purchase ? [purchase] : []);
          case "POST /rest/v1/purchases":
            assert(!purchase);
            purchase = {
              ...await req.json(),
              id: purchaseId,
              access_status: "active",
              confirmation_email_status: "pending",
              confirmation_email_attempts: 0,
              confirmation_email_claimed_at: null,
              access_token_version: 1,
            };
            return Response.json([purchase], { status: 201 });
          case "PATCH /rest/v1/purchases": {
            assert(purchase);
            const patch = await req.json();
            for (const [key, query] of url.searchParams) {
              if (key === "select") continue;
              const expected = purchase[key] === null
                ? "is.null"
                : "eq." + purchase[key];
              if (query !== expected) return Response.json([]);
            }
            Object.assign(purchase, patch);
            return Response.json([purchase]);
          }
          case "POST /rest/v1/email_send_log":
            logs.push(await req.json());
            return new Response(null, { status: 201 });
        }
      }
      unexpected.push(path);
      throw new Error("Unexpected outbound request");
    };
    await import("../../functions/stripe-webhook/index.ts");
    assert(handler);
    await t.step(
      "invalid signature cannot trigger retrieval or email",
      async () => {
        const response = await dispatch("checkout.session.completed", true);
        assertEquals(response.status, 400);
        assertEquals(await response.json(), { error: "Invalid signature" });
        assertEquals(reads, 0);
        assertEquals(messages.length, 0);
      },
    );
    await t.step(
      "valid event with unpaid current session sends nothing",
      async () => {
        assertEquals(
          (await dispatch("checkout.session.completed")).status,
          200,
        );
        assertEquals(reads, 1);
        assertEquals(purchase, undefined);
        assertEquals(messages.length, 0);
      },
    );
    await t.step(
      "the signed event cannot override a mismatched amount",
      async () => {
        session.payment_status = "paid";
        session.amount_total = 1;
        assertEquals(
          (await dispatch("checkout.session.completed")).status,
          200,
        );
        assertEquals(reads, 2);
        assertEquals(purchase, undefined);
        assertEquals(messages.length, 0);
        session.amount_total = 1599;
      },
    );
    await t.step(
      "valid success sends to the single sandbox inbox before returning",
      async () => {
        session.payment_status = "paid";
        assertEquals(
          (await dispatch("checkout.session.completed")).status,
          200,
        );
        assertEquals(reads, 3);
        assertEquals(purchase?.amount_paid, 1599);
        assertEquals(purchase?.currency, "USD");
        assertEquals(purchase?.confirmation_email_status, "accepted");
        assertEquals(messages.length, 1);
        const [{ body, key }] = messages;
        assertEquals(body.to, [env.WAITING_LIST_TEST_INBOX]);
        assert(!body.cc && !body.bcc);
        assert(!body.html.includes(session.customer_details.email));
        assertEquals(body.subject, "Your audio guide is ready");
        assert(body.html.includes(`src="${origin}/email-assets/waiting-list-logo.png"`));
        assertEquals(key, "guidebook-confirm-" + purchaseId + "-v1");
        const links = [...body.html.matchAll(/href="([^"]+)"/g)].map((m) =>
          m[1]
        );
        assertEquals(links.length, 1);
        assertEquals(links[0].split("#")[0], origin + LISTEN_PATH);
        const pass = new URLSearchParams(new URL(links[0]).hash.slice(1)).get(
          "t",
        );
        assertEquals(await verifyAccessToken(pass), { purchaseId, version: 1 });
      },
    );
    await t.step(
      "redelivery and a second event for the same session cannot duplicate mail",
      async () => {
        for (
          const type of [
            "checkout.session.async_payment_succeeded",
            "checkout.session.completed",
          ]
        ) {
          assertEquals((await dispatch(type)).status, 200);
        }
        assertEquals(reads, 5);
        assertEquals(messages.length, 1);
        assertEquals(logs.length, 1);
        assertEquals(purchase?.confirmation_email_attempts, 1);
        assertEquals(unexpected, []);
      },
    );
    await t.step(
      "missing test inbox never falls back to the Stripe customer",
      async () => {
        // Simulate a clean database and a second checkout with missing configuration.
        purchase = undefined;
        session.id = "cs_test_missing_inbox";
        session.payment_intent = "pi_fixture_missing_inbox";
        delete env.WAITING_LIST_TEST_INBOX;
        await dispatch("checkout.session.completed");
        assertEquals(reads, 6);
        assertEquals(messages.length, 1);
        assertEquals(logs.length, 1);
        assertEquals(unexpected, []);
      },
    );
  } finally {
    resource.retrieve = retrieve;
    Deno.serve = original.serve;
    Deno.env.get = original.get;
    globalThis.fetch = original.fetch;
  }
});
