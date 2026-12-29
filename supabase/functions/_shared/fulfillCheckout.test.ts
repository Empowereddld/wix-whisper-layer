// Isolated security tests for paid-checkout fulfilment. No network, no Stripe,
// no database: sessions and the database are in-memory fakes.
// Run: deno test --allow-env supabase/functions/_shared/fulfillCheckout.test.ts
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { fulfillCheckout, memberOwnsSession } from "./fulfillCheckout.ts";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const RES = "33333333-3333-4333-8333-333333333333";
const OTHER_RES = "44444444-4444-4444-8444-444444444444";
const PROD = "55555555-5555-4555-8555-555555555555";
const PRICE = "price_test_abc";

type Row = Record<string, any>;
function fakeDb(products: Row[]) {
  const purchases: Row[] = [];
  const db: any = {
    purchases,
    functions: { invoke: async () => ({}) },
    auth: { admin: { getUserById: async () => ({ data: { user: { email: "a@example.invalid" } } }) } },
    from(table: string) {
      const filters: ((r: Row) => boolean)[] = [];
      let pendingInsert: Row | null = null;
      const src = () => (table === "products" ? products : table === "purchases" ? purchases : []);
      const q: any = {
        select: () => q,
        eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), q),
        or: (expr: string) => {
          const parts = expr.split(",").map((p) => p.split(".eq."));
          filters.push((r) => parts.some(([c, v]) => r[c] === v));
          return q;
        },
        limit: () => q,
        insert: (row: Row) => ((pendingInsert = row), q),
        maybeSingle: async () => {
          if (pendingInsert) {
            const r = pendingInsert;
            if (table !== "purchases") return { data: null, error: null };
            // Mirror the real unique indexes on purchases.
            const clash = purchases.some((p) =>
              p.stripe_checkout_session_id === r.stripe_checkout_session_id ||
              (r.stripe_payment_intent_id && p.stripe_payment_intent_id === r.stripe_payment_intent_id) ||
              (r.status === "completed" && p.status === "completed" && r.user_id && p.user_id === r.user_id && p.resource_id === r.resource_id)
            );
            if (clash && r.status === "completed") return { data: null, error: { code: "23505", message: "dup" } };
            const saved = { id: crypto.randomUUID(), ...r };
            purchases.push(saved);
            return { data: { id: saved.id }, error: null };
          }
          return { data: src().find((r) => filters.every((f) => f(r))) ?? null, error: null };
        },
      };
      return q;
    },
  };
  return db;
}

const product = { id: PROD, resource_id: RES, price: 999, currency: "usd", stripe_price_id: PRICE };
function session(over: Record<string, any> = {}): any {
  return {
    id: "cs_test_" + crypto.randomUUID().replaceAll("-", ""),
    mode: "payment", status: "complete", payment_status: "paid",
    currency: "usd", amount_total: 999,
    payment_intent: "pi_" + crypto.randomUUID().replaceAll("-", ""),
    client_reference_id: A,
    metadata: { user_id: A, resource_id: RES, product_id: PROD },
    line_items: { data: [{ quantity: 1, price: { id: PRICE } }] },
    customer_details: { email: "a@example.invalid" },
    ...over,
  };
}

Deno.test("wrong account: another member cannot claim A's session", () => {
  const s = session();
  assert(memberOwnsSession(s, A));
  assertEquals(memberOwnsSession(s, B), false);
  assertEquals(memberOwnsSession({ ...s, client_reference_id: B }, A), false);
  assertEquals(memberOwnsSession({ ...s, metadata: {} }, A), false);
});

Deno.test("wrong account: entitlement is stored on the paying account only", async () => {
  const db = fakeDb([product]);
  const r = await fulfillCheckout(db, session());
  assertEquals(r.kind, "ok");
  assertEquals(db.purchases.length, 1);
  assertEquals(db.purchases[0].user_id, A);
});

Deno.test("guest purchase never grants member account access", async () => {
  const db = fakeDb([product]);
  await fulfillCheckout(db, session({ client_reference_id: null, metadata: { guest: "true", resource_id: RES, product_id: PROD } }));
  assertEquals(db.purchases[0].user_id, null);
});

Deno.test("unrelated product: mismatched resource, price, quantity, currency or amount is refused", async () => {
  const cases = [
    session({ metadata: { user_id: A, resource_id: OTHER_RES, product_id: PROD } }),
    session({ line_items: { data: [{ quantity: 1, price: { id: "price_other" } }] } }),
    session({ line_items: { data: [{ quantity: 2, price: { id: PRICE } }] } }),
    session({ line_items: { data: [{ quantity: 1, price: { id: PRICE } }, { quantity: 1, price: { id: PRICE } }] } }),
    session({ currency: "eur" }),
    session({ amount_total: 0 }),
  ];
  for (const s of cases) {
    const db = fakeDb([product]);
    const r = await fulfillCheckout(db, s);
    assertEquals(r.kind, "invalid");
    assertEquals(db.purchases.length, 0);
  }
});

Deno.test("unpaid or open sessions grant nothing", async () => {
  for (const over of [{ payment_status: "unpaid" }, { status: "open" }, { status: "expired" }, { mode: "subscription" }]) {
    const db = fakeDb([product]);
    const r = await fulfillCheckout(db, session(over));
    assert(r.kind === "pending" || r.kind === "invalid");
    assertEquals(db.purchases.length, 0);
  }
});

Deno.test("no duplicates: replaying one session records it once", async () => {
  const db = fakeDb([product]);
  const s = session();
  const first = await fulfillCheckout(db, s);
  const second = await fulfillCheckout(db, s);
  assertEquals(first.kind === "ok" && first.recordedNow, true);
  assertEquals(second.kind === "ok" && second.recordedNow, false);
  assertEquals(db.purchases.length, 1);
});

Deno.test("no duplicates: a second payment for an owned resource adds no new access", async () => {
  const db = fakeDb([product]);
  await fulfillCheckout(db, session());
  const r = await fulfillCheckout(db, session());
  assertEquals(r.kind === "ok" && r.duplicatePayment, true);
  assertEquals(db.purchases.filter((p: Row) => p.status === "completed").length, 1);
  assertEquals(db.purchases.filter((p: Row) => p.status === "duplicate_payment").length, 1);
});

Deno.test("simultaneous return and webhook fulfilment create exactly one entitlement", async () => {
  const db = fakeDb([product]);
  const s = session();
  const results = await Promise.all([fulfillCheckout(db, s), fulfillCheckout(db, s)]);
  assert(results.every(r => r.kind === "ok"));
  assertEquals(results.filter(r => r.kind === "ok" && r.recordedNow).length, 1);
  assertEquals(db.purchases.length, 1);
});

import { WAITING_LIST_ID, waitingListOrigin, waitingListOpen, waitingListPriceMatches, LISTEN_PATH } from "./waitingList.ts";
import { waitingListEmail } from "./guidebookEmail.ts";
import { digitalPrice } from "./digitalPrices.ts";

Deno.test("a Canadian pays Canadian dollars and the exact local price is required", async () => {
  const paid = session({ currency: "cad", amount_subtotal: 1399, amount_total: 1399,
    metadata: { user_id: A, resource_id: RES, product_id: PROD, amount: "1399", currency: "CAD", price_region: "CA" },
    line_items: { data: [{ quantity: 1, price: { id: "price_inline", unit_amount: 1399 } }] } });
  const db = fakeDb([product]);
  // Even if the owner changes the price between checkout and payment.
  assertEquals((await fulfillCheckout(fakeDb([{ ...product, price: 1999 }]), paid)).kind, "ok");
  assertEquals((await fulfillCheckout(db, paid)).kind, "ok");
  assertEquals([db.purchases[0].amount_paid, db.purchases[0].currency], [1399, "CAD"]);
  for (const change of [{ currency: "usd" }, { currency: "aud" },
    { line_items: { data: [{ quantity: 1, price: { id: "price_inline", unit_amount: 100 } }] } },
    { metadata: { ...paid.metadata, price_region: "XX" } }, { metadata: { ...paid.metadata, price_region: undefined } }]) {
    assertEquals((await fulfillCheckout(fakeDb([product]), { ...paid, ...change })).kind, "invalid");
  }
});

Deno.test("the audio guide settles at its local price and refuses any other amount", async () => {
  const price = digitalPrice(1599, "USD", "GB");
  const paid = session({ currency: "gbp", amount_subtotal: price.amount, amount_total: price.amount,
    metadata: { user_id: A, resource_id: WAITING_LIST_ID, product_id: PROD, amount: String(price.amount), price_region: "GB" },
    line_items: { data: [{ quantity: 1, price: { id: "price_inline", unit_amount: price.amount } }] } });
  assertEquals((await fulfillCheckout(fakeDb([guideProduct]), { ...paid, amount_total: price.amount - 1 })).kind, "invalid");
  assertEquals((await fulfillCheckout(fakeDb([guideProduct]), paid)).kind, "ok");
});

const guideProduct = { ...product, resource_id: WAITING_LIST_ID, price: 1599, is_active: true };

Deno.test("audio guide checkout is closed unless enabled, published, private and configured", () => {
  const resource = { is_published: true, is_private: true };
  for (const flag of [undefined, "1", "false"]) assert(!waitingListOpen(flag, guideProduct, resource));
  assert(!waitingListOpen("true", guideProduct, null));
  assert(!waitingListOpen("true", guideProduct, { ...resource, is_published: false }));
  assert(!waitingListOpen("true", guideProduct, { ...resource, is_private: false }));
  assert(!waitingListOpen("true", { ...guideProduct, is_active: false }, resource));
  assert(!waitingListOpen("true", { ...guideProduct, stripe_price_id: null }, resource));
  assert(waitingListOpen("true", guideProduct, resource));
});

Deno.test("audio guide requires an exact active, one-time Stripe price", () => {
  const price = { id: PRICE, active: true, unit_amount: 1599, currency: "usd", type: "one_time" };
  assert(waitingListPriceMatches(guideProduct, price));
  // A stale catalogue and Stripe price can agree with each other.
  assert(!waitingListPriceMatches({ ...guideProduct, price: 1999 }, { ...price, unit_amount: 1999 }));
  assert(!waitingListPriceMatches({ ...guideProduct, currency: "CAD" }, { ...price, currency: "cad" }));
  for (const change of [
    { id: "price_wrong" }, { active: false }, { currency: "cad" }, { unit_amount: 999 },
    { type: "recurring" }, { custom_unit_amount: { enabled: true } },
  ]) assert(!waitingListPriceMatches(guideProduct, { ...price, ...change }));
});

Deno.test("audio guide payments settle once even after sales close, underpayments fail", async () => {
  for (const guest of [true, false]) {
    const db = fakeDb([{ ...guideProduct, is_active: false }]);
    const paid = session({
      metadata: { ...(guest ? { guest: "true" } : { user_id: A }), resource_id: WAITING_LIST_ID, product_id: PROD },
      client_reference_id: guest ? null : A, amount_subtotal: 1599, amount_total: 1599,
    });
    for (const change of [{ amount_subtotal: 999 }, { amount_total: 999 }, { amount_total: 1600 },
      { total_details: { amount_tax: 1, amount_discount: 0, amount_shipping: 0 } }]) {
      assertEquals((await fulfillCheckout(db, { ...paid, ...change })).kind, "invalid");
    }
    assertEquals(db.purchases.length, 0);
    const results = await Promise.all([fulfillCheckout(db, paid), fulfillCheckout(db, paid)]);
    assertEquals(results.filter(r => r.kind === "ok" && r.recordedNow).length, 1);
    assertEquals(db.purchases.length, 1);
    assertEquals(db.purchases[0].resource_id, WAITING_LIST_ID);
    assertEquals(db.purchases[0].amount_paid, 1599);
    assertEquals(db.purchases[0].currency, "USD");
    assertEquals(db.purchases[0].user_id, guest ? null : A);
  }
});

Deno.test("guest and member confirmations open the player, only guest links contain passes", () => {
  for (const token of [undefined, "g1.signed-pass"]) {
    const message = waitingListEmail(token, "https://www.empowereddld.com");
    const expectedLink = "https://www.empowereddld.com" + LISTEN_PATH + (token ? "#t=" + token : "");
    assertEquals(message.html.split('href="' + expectedLink + '"').length - 1, 1);
    assertEquals(message.html.match(/<a\s/g)?.length, 1);
    for (const body of [message.html, message.text]) {
      assert(body.includes(expectedLink));
      assertEquals(body.includes("#t="), !!token);
      assert(!body.includes("session_id"));
      assert(!body.includes("Discussing DLD"));
      assert(!body.includes("nine minutes"));
      assert(!body.includes("You Are Not Alone"));
      assert(body.includes("Open my guide"));
      assertEquals(body.includes("Resource Library"), !token);
    }
  }
});

Deno.test("audio test redirects are limited to an explicitly configured staging origin", () => {
  const staging = "https://stage.example.org";
  assertEquals(waitingListOrigin(staging, "sk_test_example"), staging);
  assertEquals(waitingListOrigin(staging, "sk_live_example"), "https://www.empowereddld.com");
  assert(waitingListEmail(undefined, staging).text.includes(staging + LISTEN_PATH));
  for (const invalid of ["", "http://stage.example.org", "https://www.empowereddld.com", staging + "/path"]) {
    let rejected = false;
    try { waitingListOrigin(invalid, "sk_test_example"); } catch { rejected = true; }
    assert(rejected);
  }
});
