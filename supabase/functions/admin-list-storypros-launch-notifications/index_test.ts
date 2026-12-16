import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";

function request(token?: string, body: unknown = {}) {
  return new Request("https://example.test/functions/v1/admin-list-storypros-launch-notifications", {
    method: "POST",
    headers: token ? { authorization: `Bearer ${token}`, "content-type": "application/json" } : { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function fakeAdmin({ user = { id: "admin-id" }, role = "admin", rows = [], count = rows.length, error = null }: { user?: { id: string }; role?: string; rows?: { id: string }[]; count?: number; error?: unknown } = {}) {
  const calls: Array<{ table: string; range?: [number, number] }> = [];
  const client = {
    auth: { getUser: async (token: string) => token === "valid-token" ? { data: { user }, error: null } : { data: { user: null }, error: new Error("bad token") } },
    from(table: string) {
      const call = { table } as { table: string; range?: [number, number] };
      calls.push(call);
      const query = {
        select() { return this; },
        eq() { return this; },
        maybeSingle: async () => ({ data: role === "admin" ? { role } : null, error: null }),
        order() { return this; },
        range: async (start: number, end: number) => {
          call.range = [start, end];
          return { data: rows, count, error };
        },
      };
      return query;
    },
  };
  return { client, calls };
}

Deno.test("requires a signed-in administrator before reading launch requests", async () => {
  const { client, calls } = fakeAdmin({ role: "user" });
  const response = await handler(request("valid-token"), { admin: client });
  assertEquals(response.status, 403);
  assertEquals(calls.map((call) => call.table), ["user_roles"]);
});

Deno.test("rejects missing and invalid access tokens", async () => {
  const { client, calls } = fakeAdmin();
  assertEquals((await handler(request(), { admin: client })).status, 401);
  assertEquals((await handler(request("invalid-token"), { admin: client })).status, 401);
  assertEquals(calls.length, 0);
});

Deno.test("limits and paginates the admin export query", async () => {
  const { client, calls } = fakeAdmin({ rows: [{ id: "request-1" }], count: 151 });
  const response = await handler(request("valid-token", { offset: 25, limit: 500 }), { admin: client });
  assertEquals(response.status, 200);
  assertEquals(calls.at(-1)?.range, [25, 124]);
  assertEquals(await response.json(), {
    success: true,
    items: [{ id: "request-1" }],
    total: 151,
    offset: 25,
    limit: 100,
  });
});

Deno.test("uses a bounded default page for malformed pagination input", async () => {
  const { client, calls } = fakeAdmin({ rows: [], count: 0 });
  const response = await handler(request("valid-token", { offset: -5, limit: "all" }), { admin: client });
  assertEquals(response.status, 200);
  assertEquals(calls.at(-1)?.range, [0, 49]);
});
