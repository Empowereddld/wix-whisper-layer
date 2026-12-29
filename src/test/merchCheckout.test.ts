import { describe, expect, it, vi } from "vitest";
import { createCheckoutHandler, type CheckoutDeps } from "../../supabase/functions/merch-checkout/handler";
import { buildGelatoOrder, fulfilMerchSession, parseAddress, pickShipment, priceCart, type MerchOrder, type Variant } from "../../supabase/functions/_shared/merchRules";

const TOTE = "157fba55-700b-4817-a0d0-b741c7df1639";
const ORDER = "11111111-1111-4111-8111-111111111111";
const address = { firstName: "Dana", lastName: "Reader", email: "dana@example.com", phone: "", addressLine1: "100 Queen St W", addressLine2: "", city: "Toronto", state: "ON", postCode: "M5H 2N2", country: "CA" };
const FILE = { type: "default", path: `${TOTE}/abc/default.pdf`, sha256: "abc", bytes: 10 };
const variant = (patch: Partial<Variant> = {}): Variant => ({ id: TOTE, product_id: "p", title: "Default Title", product_uid: "bag_uid", product_title: "Tote Bag", print_ready: true, artwork: { product_uid: "bag_uid", page_count: null, files: [FILE] },
  prices: { CA: { amount: 2599, currency: "CAD" }, US: { amount: 1900, currency: "USD" } }, ...patch });
const quote = { quotes: [{ shipmentMethods: [
  { shipmentMethodUid: "express", price: 24.92, currency: "CAD", type: "express", minDeliveryDays: 2, maxDeliveryDays: 3 },
  { shipmentMethodUid: "purolator_ground", price: 7.97, currency: "CAD", type: "normal", minDeliveryDays: 4, maxDeliveryDays: 5 },
], carrierSurcharge: { price: 0.4, currency: "CAD" } }] };
const order = (patch: Partial<MerchOrder> = {}): MerchOrder => ({ id: ORDER, status: "awaiting_payment", currency: "CAD", total_amount: 3436, stripe_session_id: "cs_test_1234567890",
  items: [{ variantId: TOTE, productUid: "bag_uid", title: "Tote Bag", variantTitle: "Default Title", quantity: 1, unitAmount: 2599 }],
  shipping_address: { ...address, phone: null, addressLine2: null }, shipment_method_uid: "purolator_ground", gelato_order_id: null, ...patch });
const paid = { id: "cs_test_1234567890", mode: "payment", status: "complete", payment_status: "paid", amount_total: 3436, currency: "cad", metadata: { kind: "merch", order_id: ORDER }, payment_intent: "pi_1" };

function fixture(row: MerchOrder | null = order(), variants: Variant[] = [variant()]) {
  const deps = {
    authorize: vi.fn(async () => ({ result: "unauthorized" as "admin" | "unauthorized" | "forbidden" })),
    allow: vi.fn(async () => true),
    variants: vi.fn(async () => variants),
    artworkAvailable: vi.fn(async () => true),
    gelatoFind: vi.fn(async (): Promise<any> => ({ kind: "ok", data: { orders: [] } })),
    gelatoQuote: vi.fn(async (): Promise<any> => ({ kind: "ok", data: quote })),
    gelatoGet: vi.fn(async (): Promise<any> => ({ kind: "ok", data: { fulfillmentStatus: "shipped", orderType: "order", shipment: { packages: [{ trackingCode: "T1", trackingUrl: "https://track.example/T1" }] } } })),
    insertOrder: vi.fn(async (_row: Record<string, unknown>) => ORDER),
    createSession: vi.fn(async (_input: any) => ({ id: "cs_test_1234567890", url: "https://checkout.stripe.com/c/pay" })),
    attachSession: vi.fn(async () => {}),
    session: vi.fn(async (): Promise<any> => paid),
    update: vi.fn(async () => {}),
    getOrder: vi.fn(async () => row),
    transition: vi.fn(async (_id: string, _from: string, _patch: Record<string, unknown>) => true),
    printFiles: vi.fn(async (): Promise<Record<string, { type: string; url: string }[]>> => ({ [TOTE]: [{ type: "default", url: "https://files.example/tote.png" }] })),
    gelatoCreate: vi.fn(async (_payload: unknown): Promise<any> => ({ kind: "ok", data: { id: "gelato-1", orderType: "order", fulfillmentStatus: "created" } })),
  } satisfies CheckoutDeps;
  const handler = createCheckoutHandler(deps, {});
  const post = (body: unknown) => handler(new Request("https://x.test", { method: "POST", body: JSON.stringify(body) }));
  return { deps, post };
}
const cart = { region: "CA", items: [{ variantId: TOTE, quantity: 1 }], address };

describe("merch checkout on this site", () => {
  it("charges the saved regional price plus Gelato's cheapest standard shipping and surcharge", async () => {
    const { deps, post } = fixture();
    const response = await post({ action: "pay", ...cart });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ currency: "CAD", subtotal: 2599, shipping: 837, total: 3436, url: "https://checkout.stripe.com/c/pay" });
    expect(deps.insertOrder.mock.calls[0][0]).toMatchObject({ status: "awaiting_payment", total_amount: 3436, shipment_method_uid: "purolator_ground" });
    expect(deps.createSession.mock.calls[0][0]).toMatchObject({ shipping: 837, currency: "CAD" });
  });

  it("ignores any price the browser sends and rejects unknown fields", async () => {
    const { deps, post } = fixture();
    expect((await post({ action: "pay", ...cart, total: 1 })).status).toBe(400);
    const response = await post({ action: "quote", ...cart, items: [{ variantId: TOTE, quantity: 2, price: 1 }] });
    expect(await response.json()).toMatchObject({ subtotal: 5198 });
    expect(deps.insertOrder).not.toHaveBeenCalled();
  });

  it("does not take payment for an item whose print artwork is not saved", async () => {
    const { deps, post } = fixture(order(), [variant({ print_ready: false })]);
    const response = await post({ action: "pay", ...cart });
    expect(response.status).toBe(409);
    const answer = await response.json();
    expect(answer.fallback).toBeUndefined(); // no other shop is ever offered
    expect(answer.url).toBeUndefined();
    expect(deps.createSession).not.toHaveBeenCalled();
  });

  it("does not take payment when the stored file is missing or was checked for another product", async () => {
    const missing = fixture();
    missing.deps.artworkAvailable.mockResolvedValue(false);
    const changed = fixture(order(), [variant({ product_uid: "bag_new" })]);
    for (const { deps, post } of [missing, changed]) {
      expect((await post({ action: "pay", ...cart })).status).toBe(409);
      expect(deps.insertOrder).not.toHaveBeenCalled();
      expect(deps.createSession).not.toHaveBeenCalled();
    }
  });

  it("quotes, pins and orders a book with its checked page count, and refuses one without it", async () => {
    const uid = "photobooks-softcover_x";
    const book = (page_count: number | null) => fixture(order(), [variant({ product_uid: uid, artwork: { product_uid: uid, page_count, files: [FILE] } })]);
    const { deps, post } = book(30);
    expect((await post({ action: "pay", ...cart })).status).toBe(200);
    expect((deps.gelatoQuote.mock.calls as any)[0][0].products[0]).toMatchObject({ productUid: uid, pageCount: 30 });
    const items = deps.insertOrder.mock.calls[0][0].items as MerchOrder["items"];
    expect(items[0].artwork).toEqual({ files: [FILE], pageCount: 30 });
    expect(buildGelatoOrder(order({ items }), {}).items[0]).toMatchObject({ productUid: uid, pageCount: 30 });
    expect((await book(null).post({ action: "pay", ...cart })).status).toBe(409);
  });

  it("does not take payment when Gelato cannot deliver to the address", async () => {
    const { deps, post } = fixture();
    deps.gelatoQuote.mockResolvedValue({ kind: "ok", data: { quotes: [{ shipmentMethods: [{ shipmentMethodUid: "x", price: null, currency: "CAD" }] }] } });
    expect((await post({ action: "pay", ...cart })).status).toBe(422);
    expect(deps.createSession).not.toHaveBeenCalled();
  });

  it("rejects a delivery country outside the chosen region and requires a province", () => {
    expect(parseAddress({ ...address, country: "US" }, "CA")).toMatchObject({ errors: { country: expect.any(String) } });
    expect(parseAddress({ ...address, state: "" }, "CA")).toMatchObject({ errors: { state: expect.any(String) } });
    expect(priceCart([{ variantId: TOTE, quantity: 1 }], [variant()], "GB")).toEqual({ problem: "unavailable" });
    expect(pickShipment(quote, "USD")).toBeNull();
  });

  it("sends a paid order to Gelato once, for printing, with the print file", async () => {
    const { deps } = fixture();
    const result = await fulfilMerchSession(deps, paid);
    expect(result).toMatchObject({ kind: "ok", sentNow: true });
    expect(deps.gelatoCreate).toHaveBeenCalledTimes(1);
    expect(deps.gelatoCreate.mock.calls[0][0]).toMatchObject({ orderType: "order", orderReferenceId: `EDLD-M-${ORDER}`, shipmentMethodUid: "purolator_ground",
      items: [{ productUid: "bag_uid", quantity: 1, files: [{ type: "default", url: "https://files.example/tote.png" }] }], shippingAddress: { country: "CA", postCode: "M5H 2N2" } });
    expect(deps.transition.mock.calls.at(-1)).toEqual([ORDER, "paid", expect.objectContaining({ status: "sent", gelato_order_id: "gelato-1" })]);
  });

  it("does not send again when the order was already recorded or another notice claimed it", async () => {
    const recorded = fixture(order({ status: "sent" }));
    expect(await fulfilMerchSession(recorded.deps, paid)).toMatchObject({ kind: "ok", sentNow: false });
    const raced = fixture();
    raced.deps.transition.mockResolvedValueOnce(false);
    expect(await fulfilMerchSession(raced.deps, paid)).toMatchObject({ kind: "ok", sentNow: false });
    expect(recorded.deps.gelatoCreate).not.toHaveBeenCalled();
    expect(raced.deps.gelatoCreate).not.toHaveBeenCalled();
  });

  it("never fulfils an unpaid, mismatched or foreign checkout", async () => {
    const { deps } = fixture();
    expect(await fulfilMerchSession(deps, { ...paid, payment_status: "unpaid" })).toEqual({ kind: "pending" });
    expect(await fulfilMerchSession(deps, { ...paid, amount_total: 100 })).toEqual({ kind: "invalid" });
    expect(await fulfilMerchSession(deps, { ...paid, id: "cs_test_other00000" })).toEqual({ kind: "invalid" });
    expect(await fulfilMerchSession(deps, { ...paid, metadata: { resource_id: "x" } })).toEqual({ kind: "invalid" });
    expect(deps.gelatoCreate).not.toHaveBeenCalled();
  });

  it("marks a refusal or an unclear answer for the administrator instead of losing the order", async () => {
    const refused = fixture();
    refused.deps.gelatoCreate.mockResolvedValue({ kind: "refused" });
    await fulfilMerchSession(refused.deps, paid);
    expect(refused.deps.transition.mock.calls.at(-1)?.[2]).toMatchObject({ status: "send_failed", failure_category: "gelato_refused" });
    const unclear = fixture();
    unclear.deps.gelatoCreate.mockResolvedValue({ kind: "unclear" });
    await fulfilMerchSession(unclear.deps, paid);
    expect(unclear.deps.transition.mock.calls.at(-1)?.[2]).toMatchObject({ status: "needs_review" });
    const missing = fixture();
    missing.deps.printFiles.mockResolvedValue({});
    await fulfilMerchSession(missing.deps, paid);
    expect(missing.deps.gelatoCreate).not.toHaveBeenCalled();
    expect(missing.deps.transition.mock.calls.at(-1)?.[2]).toMatchObject({ status: "send_failed", failure_category: "artwork_missing" });
  });

  it("lets only administrators resend or refresh, and only orders that need it", async () => {
    const { deps, post } = fixture(order({ status: "send_failed" }));
    expect((await post({ action: "send", order_id: ORDER })).status).toBe(401);
    deps.authorize.mockResolvedValue({ result: "forbidden" });
    expect((await post({ action: "refresh", order_id: ORDER })).status).toBe(403);
    deps.authorize.mockResolvedValue({ result: "admin" });
    expect(await (await post({ action: "send", order_id: ORDER })).json()).toEqual({ status: "sent" });
    const sent = fixture(order({ status: "sent", gelato_order_id: "gelato-1" }));
    sent.deps.authorize.mockResolvedValue({ result: "admin" });
    expect((await sent.post({ action: "send", order_id: ORDER })).status).toBe(409);
    expect(await (await sent.post({ action: "refresh", order_id: ORDER })).json()).toMatchObject({ gelato_status: "shipped", tracking: [{ code: "T1", url: "https://track.example/T1" }] });
  });

  it("adopts an order Gelato already holds instead of creating a second one", async () => {
    const { deps, post } = fixture(order({ status: "needs_review" }));
    deps.authorize.mockResolvedValue({ result: "admin" });
    deps.gelatoFind.mockResolvedValueOnce({ kind: "unclear" });
    expect((await post({ action: "send", order_id: ORDER })).status).toBe(502);
    deps.gelatoFind.mockResolvedValueOnce({ kind: "ok", data: { orders: [{ id: "gelato-1", orderReferenceId: `EDLD-M-${ORDER}`, orderType: "order", fulfillmentStatus: "created" }] } });
    expect(await (await post({ action: "send", order_id: ORDER })).json()).toEqual({ status: "sent" });
    expect(deps.gelatoCreate).not.toHaveBeenCalled();
  });

  it("confirms a paid order to the buyer without address or contact details", async () => {
    const { post } = fixture(order({ status: "sent" }));
    const body = await (await post({ action: "confirm", session_id: "cs_test_1234567890" })).json();
    expect(body.state).toBe("paid");
    expect(JSON.stringify(body)).not.toMatch(/Queen|dana@|Reader/);
    expect((await post({ action: "confirm", session_id: "nope" })).status).toBe(404);
  });

  it("keeps the same Gelato reference for an order so a resend cannot duplicate it", () => {
    const files = { [TOTE]: [{ type: "default", url: "https://files.example/tote.png" }] };
    expect(buildGelatoOrder(order(), files).orderReferenceId).toBe(buildGelatoOrder(order({ status: "send_failed" }), files).orderReferenceId);
  });
});
