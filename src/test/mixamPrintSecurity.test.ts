import { describe, expect, it, vi } from "vitest";
import { createPrintHandler } from "../../supabase/functions/mixam-print/handler";

function fixture(role: "admin" | "unauthorized" | "forbidden" = "admin") {
  const deps = { authorize: vi.fn(async () => role), configured: vi.fn(() => ({ tokenConfigured: true, regionConfigured: true })), orders: vi.fn(async () => []) };
  const handler = createPrintHandler(deps, { "Access-Control-Allow-Origin": "*" });
  const call = (body: unknown) => handler(new Request("https://example.test", { method: "POST", body: JSON.stringify(body) }));
  return { deps, call, handler };
}
describe("Mixam print setup safeguards", () => {
  it("requires verified sign-in before revealing setup or orders", async () => {
    const f = fixture("unauthorized");
    expect((await f.call({ action: "status" })).status).toBe(401);
    expect((await f.call({ action: "orders" })).status).toBe(401);
    expect(f.deps.configured).not.toHaveBeenCalled();
    expect(f.deps.orders).not.toHaveBeenCalled();
  });
  it("denies ordinary members", async () => {
    const f = fixture("forbidden");
    expect((await f.call({ action: "orders" })).status).toBe(403);
    expect(f.deps.orders).not.toHaveBeenCalled();
  });
  it("reports saved credentials without claiming a verified connection or enabled printing", async () => {
    const response = await fixture().call({ action: "status" });
    expect(await response.json()).toEqual({ tokenConfigured: true, regionConfigured: true, connectionVerified: false, submissionEnabled: false, productFamily: "Dan & Daria books", setupStatus: "awaiting_api_specification" });
  });
  it("does not allow submission or client-provided fulfillment data", async () => {
    const f = fixture();
    expect((await f.call({ action: "submit", paymentMethod: "CARD_ON_FILE" })).status).toBe(400);
    expect((await f.call({ action: "status", token: "untrusted-input" })).status).toBe(400);
    expect(f.deps.orders).not.toHaveBeenCalled();
  });
  it("reads the administrator order ledger", async () => {
    const f = fixture();
    expect(await (await f.call({ action: "orders" })).json()).toEqual({ orders: [] });
    expect(f.deps.orders).toHaveBeenCalledOnce();
  });
  it("fails closed and never echoes upstream errors", async () => {
    const f = fixture();
    f.deps.authorize.mockRejectedValue(new Error("private provider diagnostics"));
    const response = await f.call({ action: "status" });
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private provider diagnostics");
    expect(f.deps.configured).not.toHaveBeenCalled();
  });
});