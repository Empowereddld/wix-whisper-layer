import { describe, expect, it, vi } from "vitest";
import { createPrintHandler, type PrintOrder } from "../../supabase/functions/mixam-print/handler";
import { buildOrderPayload, parseDraft, verifyMixamSignature } from "../../supabase/functions/_shared/mixamPrint";

const ID = "11111111-1111-4111-8111-111111111111";
const address = { firstName: "Dana", lastName: "Reader", line1: "1 Test Street", town: "Toronto", county: "ON", postcode: "M5V 2T6", country: "CA", phoneNumber: "+1 416 555 0100", emailAddress: "dana@example.com" };
const draftInput = { product_label: "Dan & Daria Book 1", specification: "100~1-bd{5c-5f-8p-1st-3sw}", copies: 2, cover_url: "https://files.example.com/cover.pdf", body_url: "https://files.example.com/body.pdf", delivery: address };
const account = { email: "owner@example.com", addressBook: { defaultBillingAddress: { ...address, phone: address.phoneNumber, email: address.emailAddress } } };
const order = (patch: Partial<PrintOrder> = {}): PrintOrder => ({
  id: ID, status: "awaiting_review", mode: "test", product_label: "Dan & Daria Book 1", universal_key: "2~1-bd{5c-5f-8p-1st-3sw}", sub_product_id: 0, copies: 2,
  artwork: [{ name: "cover.pdf", url: "https://files.example.com/cover.pdf" }, { name: "body.pdf", url: "https://files.example.com/body.pdf" }],
  delivery_address: address, provider_order_id: null, submitted_at: null, ...patch,
});

function fixture(role: "admin" | "unauthorized" | "forbidden" = "admin", row: PrintOrder | null = order()) {
  const ok = (data: unknown) => ({ kind: "ok" as const, data });
  const deps = {
    authorize: vi.fn(async () => role === "admin" ? { result: "admin" as const, userId: "admin-1" } : { result: role }),
    configured: vi.fn(() => ({ tokenConfigured: true, loginConfigured: false, regionConfigured: true })),
    livePaymentMethod: vi.fn((): "CARD_ON_FILE" | "ACCOUNT" | null => null),
    orders: vi.fn(async () => []),
    getOrder: vi.fn(async () => row),
    insertDraft: vi.fn(async () => order()),
    claimForSend: vi.fn(async (): Promise<PrintOrder | null> => row && { ...row, status: "submitting" }),
    update: vi.fn(async (_id: string, _expected: string, _patch: Record<string, unknown>) => true),
    mixam: {
      account: vi.fn(async (): Promise<any> => ok(account)),
      specification: vi.fn(async (): Promise<any> => ok({ product: "BROCHURES", copies: 2, components: [{ componentType: "BOUND", pages: 8 }] })),
      createOrder: vi.fn(async (_payload: unknown): Promise<any> => ok({ order: { id: "mixam-1", orderNumber: 1234, orderStatus: "INIT" } })),
      orderStatus: vi.fn(async (): Promise<any> => ok({ status: "ONHOLD", statusReason: "Artwork has errors", items: [{ errors: [{ filename: "cover.pdf", page: 1, message: "Wrong size" }] }] })),
      accountOrders: vi.fn(async (): Promise<any> => ok({ orders: [] })),
    },
    callbackUrl: vi.fn((id: string, key: string) => `https://example.test/callback?order=${id}&key=${key}`),
    randomKey: vi.fn(() => "k".repeat(64)),
    now: vi.fn(() => Date.parse("2026-12-14T12:00:00Z")),
  };
  const handler = createPrintHandler(deps, { "Access-Control-Allow-Origin": "*" });
  const call = (body: unknown) => handler(new Request("https://example.test", { method: "POST", body: JSON.stringify(body) }));
  return { deps, call };
}

describe("Mixam print access", () => {
  it("requires a verified administrator for every action, including sending", async () => {
    for (const role of ["unauthorized", "forbidden"] as const) {
      const f = fixture(role);
      const expected = role === "unauthorized" ? 401 : 403;
      for (const body of [{ action: "status" }, { action: "orders" }, { action: "create_draft", draft: draftInput }, { action: "send", id: ID, confirmed: true }]) {
        expect((await f.call(body)).status).toBe(expected);
      }
      expect(f.deps.orders).not.toHaveBeenCalled();
      expect(f.deps.insertDraft).not.toHaveBeenCalled();
      expect(f.deps.mixam.createOrder).not.toHaveBeenCalled();
    }
  });
  it("rejects unknown actions and extra fields such as a payment method", async () => {
    const f = fixture();
    expect((await f.call({ action: "submit" })).status).toBe(400);
    expect((await f.call({ action: "send", id: ID, confirmed: true, paymentMethod: "CARD_ON_FILE" })).status).toBe(400);
    expect((await f.call({ action: "status", token: "untrusted" })).status).toBe(400);
    expect(f.deps.mixam.createOrder).not.toHaveBeenCalled();
  });
  it("fails closed and never echoes internal errors", async () => {
    const f = fixture();
    f.deps.authorize.mockRejectedValue(new Error("private provider diagnostics"));
    const response = await f.call({ action: "status" });
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private provider diagnostics");
  });
});

describe("Mixam order review before sending", () => {
  it("saves a new order for review without contacting Mixam", async () => {
    const f = fixture();
    expect((await f.call({ action: "create_draft", draft: draftInput })).status).toBe(201);
    expect(f.deps.insertDraft).toHaveBeenCalledOnce();
    expect(f.deps.mixam.createOrder).not.toHaveBeenCalled();
    expect(f.deps.mixam.account).not.toHaveBeenCalled();
  });
  it("does not send without the administrator's confirmation", async () => {
    const f = fixture();
    expect((await f.call({ action: "send", id: ID })).status).toBe(400);
    expect((await f.call({ action: "send", id: ID, confirmed: false })).status).toBe(400);
    expect(f.deps.claimForSend).not.toHaveBeenCalled();
    expect(f.deps.mixam.createOrder).not.toHaveBeenCalled();
  });
  it("sends a confirmed test order once, as a test order, and records Mixam's order", async () => {
    const f = fixture();
    expect(await (await f.call({ action: "send", id: ID, confirmed: true })).json()).toEqual({ outcome: "submitted" });
    expect(f.deps.mixam.createOrder).toHaveBeenCalledOnce();
    const payload = f.deps.mixam.createOrder.mock.calls[0][0] as any;
    expect(payload.paymentMethod).toBe("TEST_ORDER");
    expect(payload.metadata.externalOrderId).toBe(`EDLD-${ID}`);
    expect(f.deps.update).toHaveBeenCalledWith(ID, "submitting", expect.objectContaining({ status: "submitted", provider_order_id: "mixam-1", provider_order_number: "1234" }));
  });
  it("never sends an order that another request already claimed or that was already sent", async () => {
    const raced = fixture();
    raced.deps.claimForSend.mockResolvedValue(null);
    expect((await raced.call({ action: "send", id: ID, confirmed: true })).status).toBe(409);
    expect(raced.deps.mixam.createOrder).not.toHaveBeenCalled();
    for (const status of ["submitted", "submitting", "needs_review", "cancelled"]) {
      const f = fixture("admin", order({ status }));
      expect((await f.call({ action: "send", id: ID, confirmed: true })).status).toBe(409);
      expect(f.deps.claimForSend).not.toHaveBeenCalled();
      expect(f.deps.mixam.createOrder).not.toHaveBeenCalled();
    }
  });
  it("refuses paid orders while paid printing is switched off", async () => {
    const f = fixture("admin", order({ mode: "live" }));
    expect((await f.call({ action: "send", id: ID, confirmed: true })).status).toBe(409);
    expect((await f.call({ action: "create_draft", draft: { ...draftInput, mode: "live" } })).status).toBe(409);
    expect(f.deps.mixam.createOrder).not.toHaveBeenCalled();
    expect(f.deps.insertDraft).not.toHaveBeenCalled();
  });
  it("marks an unclear Mixam answer for checking instead of allowing a resend", async () => {
    const f = fixture();
    f.deps.mixam.createOrder.mockResolvedValue({ kind: "unavailable" });
    expect((await f.call({ action: "send", id: ID, confirmed: true })).status).toBe(502);
    expect(f.deps.update).toHaveBeenCalledWith(ID, "submitting", expect.objectContaining({ status: "needs_review" }));
  });
  it("marks a clear Mixam refusal as not accepted so it can be corrected", async () => {
    const f = fixture();
    f.deps.mixam.createOrder.mockResolvedValue({ kind: "rejected", status: 400, message: "Invalid request payload" });
    expect((await f.call({ action: "send", id: ID, confirmed: true })).status).toBe(502);
    expect(f.deps.update).toHaveBeenCalledWith(ID, "submitting", expect.objectContaining({ status: "failed", failure_category: "rejected" }));
  });
  it("does not claim or send when Mixam sign-in or the billing address is not ready", async () => {
    const expired = fixture();
    expired.deps.mixam.account.mockResolvedValue({ kind: "credentials" });
    expect((await expired.call({ action: "send", id: ID, confirmed: true })).status).toBe(409);
    const noBilling = fixture();
    noBilling.deps.mixam.account.mockResolvedValue({ kind: "ok", data: { addressBook: {} } });
    expect((await noBilling.call({ action: "send", id: ID, confirmed: true })).status).toBe(409);
    for (const f of [expired, noBilling]) {
      expect(f.deps.claimForSend).not.toHaveBeenCalled();
      expect(f.deps.mixam.createOrder).not.toHaveBeenCalled();
    }
  });
  it("only cancels orders that have not been sent", async () => {
    expect((await fixture().call({ action: "cancel", id: ID })).status).toBe(200);
    expect((await fixture("admin", order({ status: "submitted" })).call({ action: "cancel", id: ID })).status).toBe(409);
  });
});

describe("Mixam status updates", () => {
  it("stores Mixam's status, reason and print file problems for a sent order", async () => {
    const f = fixture("admin", order({ status: "submitted", provider_order_id: "mixam-1" }));
    expect((await f.call({ action: "refresh", id: ID })).status).toBe(200);
    expect(f.deps.update).toHaveBeenCalledWith(ID, "submitted", expect.objectContaining({
      provider_status: "ONHOLD", provider_status_reason: "Artwork has errors", provider_issues: [{ file: "cover.pdf", page: 1, message: "Wrong size" }],
    }));
  });
  it("finds an unclear order at Mixam by its reference, and only frees it for resending after 15 minutes without a record", async () => {
    const found = fixture("admin", order({ status: "needs_review", submitted_at: "2026-12-14T11:59:00Z" }));
    found.deps.mixam.accountOrders.mockResolvedValue({ kind: "ok", data: { orders: [{ id: "mixam-9", orderNumber: 77, orderStatus: "PENDING", externalMetadata: { externalOrderId: `EDLD-${ID}` } }] } });
    expect(await (await found.call({ action: "refresh", id: ID })).json()).toEqual({ outcome: "found" });
    expect(found.deps.update).toHaveBeenCalledWith(ID, "needs_review", expect.objectContaining({ status: "submitted", provider_order_id: "mixam-9" }));

    const recent = fixture("admin", order({ status: "needs_review", submitted_at: "2026-12-14T11:55:00Z" }));
    expect((await (await recent.call({ action: "refresh", id: ID })).json()).outcome).toBe("waiting");
    expect(recent.deps.update).not.toHaveBeenCalledWith(ID, "needs_review", expect.objectContaining({ status: "failed" }));

    const old = fixture("admin", order({ status: "needs_review", submitted_at: "2026-12-14T11:40:00Z" }));
    expect((await (await old.call({ action: "refresh", id: ID })).json()).outcome).toBe("not_received");
    expect(old.deps.update).toHaveBeenCalledWith(ID, "needs_review", expect.objectContaining({ status: "failed" }));
  });
  it("accepts Mixam's documented signature test vector and rejects a changed body or a stale time", async () => {
    const header = "t=1764150000,v1=f6db7c7e5a74d4acfa152e5f3f247bb783a26d6119bac0aa6842fdcaa3fb2759";
    const body = '{"orderId":"abc","status":"CONFIRMED","note":"Café"}';
    expect(await verifyMixamSignature("whsec_test", header, body, 1764150000)).toBe(true);
    expect(await verifyMixamSignature("whsec_test", header, body.replace("CONFIRMED", "DISPATCHED"), 1764150000)).toBe(false);
    expect(await verifyMixamSignature("whsec_test", header, body, 1764150000 + 301)).toBe(false);
    expect(await verifyMixamSignature("whsec_test", null, body, 1764150000)).toBe(false);
  });
});

describe("Mixam order details", () => {
  it("builds the order Mixam's contract requires from the reviewed details", () => {
    const parsed = parseDraft(draftInput);
    if ("errors" in parsed) throw new Error("draft should be valid");
    expect(parsed.draft.universal_key).toBe("2~1-bd{5c-5f-8p-1st-3sw}");
    const payload = buildOrderPayload({ id: ID, ...parsed.draft }, { product: "BROCHURES", billing: address, callbackUrl: "https://example.test/cb", paymentMethod: "TEST_ORDER" });
    expect(payload.orderItems).toEqual([{ product: "BROCHURES", subProductId: 0, quoteType: "QUOTE", universalKey: "2~1-bd{5c-5f-8p-1st-3sw}",
      assets: [{ name: "cover.pdf", url: "https://files.example.com/cover.pdf" }, { name: "body.pdf", url: "https://files.example.com/body.pdf" }],
      metadata: { externalItemId: `EDLD-${ID}-1`, itemSource: "API" } }]);
    expect(payload.deliveries).toEqual([{ address, itemDeliveryDetails: [{ itemId: `EDLD-${ID}-1`, copies: 2 }] }]);
    expect(payload.metadata).toEqual({ externalOrderId: `EDLD-${ID}`, statusCallbackUrl: "https://example.test/cb" });
  });
  it("reads the specification and sub-product from a Mixam quote link", () => {
    const parsed = parseDraft({ ...draftInput, copies: 30, specification: "https://mixam.ca/booklets?copies=100&productId=1&subProductId=100009&universalKey=100%7E1-bd%7B5c-5f-8p-1st-3sw%7D" });
    expect("draft" in parsed && parsed.draft).toMatchObject({ universal_key: "30~1-bd{5c-5f-8p-1st-3sw}", sub_product_id: 100009, copies: 30 });
  });
  it("rejects insecure file links, bad countries, zero copies and missing address details", () => {
    const parsed = parseDraft({ ...draftInput, copies: 0, cover_url: "http://files.example.com/cover.pdf", body_url: "https://user:pass@files.example.com/body.pdf", specification: "not a key", delivery: { ...address, country: "Canada", town: "" } });
    expect(parsed.ok).toBe(false);
    if ("errors" in parsed) expect(Object.keys(parsed.errors).sort()).toEqual(["body_url", "copies", "cover_url", "delivery.country", "delivery.town", "specification"]);
  });
});
