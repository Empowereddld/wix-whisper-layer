// deno-lint-ignore-file no-explicit-any
import {
  type Address, type FulfilDeps, type FulfilResult, type MerchOrder, type PricedLine, type PrintLine, type Variant,
  fulfilMerchSession, gelatoReference, isUuid, parseAddress, parseCart, pickShipment, priceCart, printLines, quoteBody, recordPlaced, REGION_COUNTRIES, sendToGelato, summarizeGelato,
} from "../_shared/merchRules.ts";
import { copiesOf } from "../_shared/merchBundles.ts";

export type Caller = { result: "admin" | "unauthorized" | "forbidden" };
export type CheckoutDeps = FulfilDeps & {
  authorize: (request: Request) => Promise<Caller>;
  allow: (request: Request, bucket: string, max: number) => Promise<boolean>;
  variants: (ids: string[]) => Promise<Variant[]>;
  /** Checks, before any payment, that each pinned print file is stored privately. */
  artworkAvailable: (lines: PrintLine[]) => Promise<boolean>;
  gelatoFind: (reference: string) => Promise<{ kind: "ok"; data: any } | { kind: "refused" } | { kind: "unclear" }>;
  gelatoQuote: (body: unknown) => Promise<{ kind: "ok"; data: unknown } | { kind: "refused" } | { kind: "unclear" }>;
  gelatoGet: (orderId: string) => Promise<{ kind: "ok"; data: unknown } | { kind: "refused" } | { kind: "unclear" }>;
  insertOrder: (row: Record<string, unknown>) => Promise<string>;
  createSession: (input: { orderId: string; lines: PricedLine[]; shipping: number; currency: string; email: string; request: Request }) => Promise<{ id: string; url: string }>;
  attachSession: (orderId: string, sessionId: string) => Promise<void>;
  session: (sessionId: string) => Promise<Parameters<typeof fulfilMerchSession>[1] | null>;
  update: (orderId: string, patch: Record<string, unknown>) => Promise<void>;
};

const ALLOWED: Record<string, string[]> = { quote: ["action", "region", "items", "address"], pay: ["action", "region", "items", "address"], confirm: ["action", "session_id"], send: ["action", "order_id"], refresh: ["action", "order_id"] };
const NOT_READY = { error: "Some items in your cart are not available to order yet. Remove them to continue." };
const NOT_IN_REGION = "The five-book set is only available for delivery in Canada. Remove it to continue.";
const UNAVAILABLE = "Some items in your cart are no longer available. Please review your cart.";

export function createCheckoutHandler(deps: CheckoutDeps, cors: Record<string, string>) {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

  // Shared by quote and pay, so the amount charged is always worked out again on the server.
  async function price(body: Record<string, unknown>) {
    const region = typeof body.region === "string" ? body.region : "";
    if (!Object.keys(REGION_COUNTRIES).includes(region)) return { response: json({ error: "Choose your region and try again." }, 400) };
    const cart = parseCart(body.items);
    if ("errors" in cart) return { response: json({ error: cart.errors.items, fields: cart.errors }, 400) };
    const address = parseAddress(body.address, region);
    if ("errors" in address) return { response: json({ error: "Please check the highlighted fields.", fields: address.errors }, 400) };
    const priced = priceCart(cart, await deps.variants([...copiesOf(cart).keys()]), region);
    if ("problem" in priced) return { response: json(priced.problem === "not_ready" ? NOT_READY : { error: priced.problem === "not_in_region" ? NOT_IN_REGION : UNAVAILABLE }, 409) };
    if (!(await deps.artworkAvailable(printLines(priced.lines)))) return { response: json(NOT_READY, 409) };
    const quote = await deps.gelatoQuote(quoteBody("EDLD-quote", priced.currency, address, priced.lines));
    if (quote.kind === "unclear") return { response: json({ error: "Shipping could not be calculated just now. Please try again in a moment." }, 503) };
    const shipment = quote.kind === "ok" ? pickShipment(quote.data, priced.currency) : null;
    if (!shipment) return { response: json({ error: "We could not find delivery to this address. Please check the address and postal code.", fields: { addressLine1: "Check this address." } }, 422) };
    return { region, address: address as Address, ...priced, shipment };
  }

  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    try {
      const raw = await request.text();
      if (raw.length > 8192) return json({ error: "Request too large" }, 400);
      let body: Record<string, unknown>;
      try { body = JSON.parse(raw); } catch { return json({ error: "Invalid request" }, 400); }
      const action = body && typeof body === "object" && !Array.isArray(body) && typeof body.action === "string" ? body.action : "";
      if (!ALLOWED[action] || Object.keys(body).some(key => !ALLOWED[action].includes(key))) return json({ error: "Invalid request" }, 400);

      if (action === "quote" || action === "pay") {
        if (!(await deps.allow(request, `merch-${action}`, action === "pay" ? 10 : 30))) return json({ error: "Too many attempts. Please try again later." }, 429);
        const p = await price(body);
        if ("response" in p) return p.response as Response;
        const total = p.subtotal + p.shipment.amount;
        const summary = { currency: p.currency, subtotal: p.subtotal, shipping: p.shipment.amount, total, delivery: { minDays: p.shipment.minDays, maxDays: p.shipment.maxDays } };
        if (action === "quote") return json(summary);
        const orderId = await deps.insertOrder({
          source: "site", status: "awaiting_payment", region: p.region, currency: p.currency, items: p.lines, shipping_address: p.address,
          customer_name: `${p.address.firstName} ${p.address.lastName}`, customer_email: p.address.email.toLowerCase(),
          subtotal_amount: p.subtotal, shipping_amount: p.shipment.amount, total_amount: total, total_price: total / 100,
          shipment_method_uid: p.shipment.methodUid, financial_status: "awaiting payment", ordered_at: new Date().toISOString(),
        });
        const session = await deps.createSession({ orderId, lines: p.lines, shipping: p.shipment.amount, currency: p.currency, email: p.address.email, request });
        await deps.attachSession(orderId, session.id);
        return json({ ...summary, url: session.url });
      }

      if (action === "confirm") {
        if (typeof body.session_id !== "string" || !/^cs_[A-Za-z0-9_]{10,200}$/.test(body.session_id)) return json({ error: "Order not found" }, 404);
        if (!(await deps.allow(request, "merch-confirm", 60))) return json({ error: "Too many attempts. Please try again later." }, 429);
        const session = await deps.session(body.session_id);
        const result: FulfilResult = session ? await fulfilMerchSession(deps, session) : { kind: "invalid" };
        if (result.kind === "pending") return json({ state: "pending" });
        if (result.kind === "invalid") return json({ error: "Order not found" }, 404);
        // Only what the buyer already saw: no address or contact details.
        const o = result.order as MerchOrder & { subtotal_amount?: number; shipping_amount?: number };
        return json({ state: "paid", order: { currency: o.currency, total: o.total_amount, subtotal: o.subtotal_amount ?? null, shipping: o.shipping_amount ?? null,
          items: o.items.map(l => ({ title: l.title, variantTitle: l.variantTitle, quantity: l.quantity, ...(l.contents ? { includes: l.contents.map(c => c.title) } : {}) })) } });
      }

      const caller = await deps.authorize(request);
      if (caller.result === "unauthorized") return json({ error: "Sign in required" }, 401);
      if (caller.result === "forbidden") return json({ error: "Administrator access required" }, 403);
      if (!isUuid(body.order_id)) return json({ error: "Order not found" }, 404);
      const order = await deps.getOrder(body.order_id);
      if (!order) return json({ error: "Order not found" }, 404);

      if (action === "send") {
        // "paid" with no answer for two minutes means the first attempt stopped part-way.
        const stalled = order.status === "paid" && Date.now() - new Date(order.updated_at || 0).getTime() > 120_000;
        if (!["send_failed", "needs_review"].includes(order.status) && !stalled) return json({ error: "This order cannot be sent again in its current state." }, 409);
        // An earlier attempt may have reached Gelato without an answer, so look for it before creating anything.
        const reference = gelatoReference(order.id);
        const found = await deps.gelatoFind(reference);
        if (found.kind !== "ok" || !Array.isArray(found.data?.orders)) return json({ error: "Gelato could not be reached, so nothing was sent. Please try again." }, 502);
        const existing = found.data.orders.find((o: any) => o?.orderReferenceId === reference && typeof o.id === "string");
        if (order.status !== "paid" && !(await deps.transition(order.id, order.status, { status: "paid", failure_category: null }))) return json({ error: "This order was just updated. Refresh and try again." }, 409);
        if (order.status === "paid") await deps.update(order.id, { failure_category: null });
        if (existing) return json({ status: await recordPlaced(deps, order.id, existing) });
        return json({ status: await sendToGelato(deps, { ...order, status: "paid" }) });
      }

      if (!order.gelato_order_id) return json({ error: "This order has not reached Gelato yet." }, 409);
      const answer = await deps.gelatoGet(order.gelato_order_id);
      if (answer.kind !== "ok") return json({ error: "Gelato could not be reached. Please try again." }, 502);
      const summary = summarizeGelato(answer.data);
      await deps.update(order.id, { ...summary, gelato_checked_at: new Date().toISOString() });
      return json(summary);
    } catch (error) {
      console.error("merch-checkout failed", error instanceof Error ? error.name : "error");
      return json({ error: "Something went wrong. You have not been charged. Please try again." }, 500);
    }
  };
}
