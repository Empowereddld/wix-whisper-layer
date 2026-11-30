import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { memberHasActivePurchase } from "./memberPurchaseAccess.ts";

const rows = [
  { user_id: "buyer", resource_id: "disputed", status: "completed", access_status: "suspended" },
  { user_id: "buyer", resource_id: "other", status: "completed", access_status: "active" },
  { user_id: "stranger", resource_id: "disputed", status: "completed", access_status: "active" },
];
function database(records = rows, error: unknown = null) {
  return { from: () => {
    let selected = [...records];
    const query = {
      select: () => query,
      eq: (key: string, value: string) => { selected = selected.filter(row => row[key as keyof typeof row] === value); return query; },
      limit: async (n: number) => ({ data: selected.slice(0, n), error }),
    };
    return query;
  } };
}
Deno.test("download lookup refuses suspended purchase but preserves unrelated active purchase", async () => {
  assertEquals(await memberHasActivePurchase(database(), "buyer", "disputed"), false);
  assertEquals(await memberHasActivePurchase(database(), "buyer", "other"), true);
});
Deno.test("won dispute restores only the buyer's matching resource", async () => {
  const restored = rows.map(row => row.user_id === "buyer" && row.resource_id === "disputed" ? { ...row, access_status: "active" } : row);
  assertEquals(await memberHasActivePurchase(database(restored), "buyer", "disputed"), true);
  assertEquals(await memberHasActivePurchase(database(restored), "buyer", "other"), true);
  assertEquals(await memberHasActivePurchase(database(restored), "another", "disputed"), false);
});
Deno.test("refunded, revoked, unknown access and lookup errors cannot authorize downloads", async () => {
  for (const change of [{ status: "refunded", access_status: "active" }, { status: "completed", access_status: "revoked" }, { status: "completed", access_status: "" }]) {
    assertEquals(await memberHasActivePurchase(database([{ user_id: "buyer", resource_id: "one", ...change }]), "buyer", "one"), false);
  }
  await assertRejects(() => memberHasActivePurchase(database([], true), "buyer", "one"));
});