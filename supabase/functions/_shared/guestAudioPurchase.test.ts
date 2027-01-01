import { strict as assert } from "node:assert";
import { verifiedGuestAudioPurchase } from "./guestAudioPurchase.ts";
import { WAITING_LIST_ID } from "./waitingList.ts";

const member = { id: "member", email: "P_ar%ent+test@example.org", email_confirmed_at: "2026-01-01" };
const purchase = {
  user_id: null as string | null, resource_id: WAITING_LIST_ID, status: "completed",
  access_status: "active", customer_email: member.email.toLowerCase(),
};

function db(row = purchase, error = false) {
  let match = true;
  const filter = (key: keyof typeof row, value: unknown) => {
    match = match && row[key] === value;
    return query;
  };
  const query = {
    select(column: string) { assert.equal(column, "customer_email"); return query; },
    eq: filter, is: filter,
    ilike(column: string, pattern: string) {
      assert.equal(column, "customer_email");
      assert.equal(pattern, "p\\_ar\\%ent+test@example.org");
      return query;
    },
    limit(n: number) { assert.equal(n, 1); return query; },
    maybeSingle: () => ({ data: match ? row : null, error }),
  };
  return { from(table: string) { assert.equal(table, "purchases"); return query; } };
}

Deno.test("confirmed email matches the guest's active guide without changing the order", async () => {
  assert.equal(await verifiedGuestAudioPurchase(db(), member), true);
  assert.equal(await verifiedGuestAudioPurchase(db({ ...purchase, customer_email: member.email }), member), true);
});

Deno.test("no confirmed account email means no guest lookup", async () => {
  for (const changes of [{ email_confirmed_at: null }, { email: undefined }, { email: "" }, { id: "" }]) {
    assert.equal(await verifiedGuestAudioPurchase(null, { ...member, ...changes }), false);
  }
});

Deno.test("no access through another account, a loose email match, another product or an inactive order", async () => {
  for (const changes of [
    { user_id: "other" }, { resource_id: "other" }, { customer_email: "pXarYent+test@example.org" },
    { status: "refunded" }, { status: "pending" }, { access_status: "revoked" }, { access_status: "suspended" },
  ]) {
    assert.equal(await verifiedGuestAudioPurchase(db({ ...purchase, ...changes }), member), false);
  }
  await assert.rejects(verifiedGuestAudioPurchase(db(purchase, true), member));
});
