import {
  billingFromAccount, buildOrderPayload, externalOrderId, parseDraft, sha256Hex, summarizeStatus,
  type Address, type Draft, type MixamResult,
} from "../_shared/mixamPrint.ts";

export type PrintOrder = {
  id: string; status: string; mode: "test" | "live"; product_label: string; universal_key: string | null; sub_product_id: number;
  copies: number | null; artwork: { name: string; url: string }[] | null; delivery_address: Address | null;
  provider_order_id: string | null; submitted_at: string | null; [key: string]: unknown;
};
type Authorization = { result: "admin"; userId: string } | { result: "unauthorized" | "forbidden" };

export type PrintDependencies = {
  authorize: (request: Request) => Promise<Authorization>;
  configured: () => { tokenConfigured: boolean; loginConfigured: boolean; regionConfigured: boolean };
  /** Payment method for paid orders, or null while the owner has not approved paid printing. */
  livePaymentMethod: () => "CARD_ON_FILE" | "ACCOUNT" | null;
  orders: () => Promise<PrintOrder[]>;
  getOrder: (id: string) => Promise<PrintOrder | null>;
  insertDraft: (draft: Draft, userId: string) => Promise<PrintOrder>;
  /** Atomically moves an order from awaiting_review/failed to submitting; null when another request got there first. */
  claimForSend: (id: string, userId: string, callbackKeyHash: string) => Promise<PrintOrder | null>;
  /** Updates an order only while it still has the expected status; false when it changed meanwhile. */
  update: (id: string, expectedStatus: string, patch: Record<string, unknown>) => Promise<boolean>;
  mixam: {
    account: () => Promise<MixamResult>;
    specification: (universalKey: string) => Promise<MixamResult>;
    createOrder: (payload: unknown) => Promise<MixamResult>;
    orderStatus: (providerOrderId: string) => Promise<MixamResult>;
    accountOrders: () => Promise<MixamResult>;
  };
  callbackUrl: (id: string, key: string) => string;
  randomKey: () => string;
  now: () => number;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTIONS: Record<string, string[]> = {
  status: [], orders: [], check: [], create_draft: ["draft"], cancel: ["id"], preview: ["id"], send: ["id", "confirmed"], refresh: ["id"],
};
const RECONCILE_WAIT_MS = 15 * 60_000;

const connectionMessage = (result: MixamResult) =>
  result.kind === "credentials" ? "Mixam did not accept the saved sign-in. Mixam tokens expire after one hour, so save the Mixam account email and password instead."
  : result.kind === "not_configured" ? "Mixam sign-in details or region are not saved yet."
  : result.kind === "rejected" ? `Mixam did not accept this request${result.message ? `: ${result.message}` : "."}`
  : "Mixam could not be reached. Please try again in a few minutes.";

function describeSpecification(data: any) {
  const components = Array.isArray(data?.components) ? data.components.slice(0, 6).map((c: any) => ({
    type: typeof c?.componentType === "string" ? c.componentType : "", pages: Number.isInteger(c?.pages) ? c.pages : null,
    binding: typeof c?.binding?.type === "string" ? c.binding.type : null, lamination: typeof c?.lamination === "string" ? c.lamination : null,
    orientation: typeof c?.orientation === "string" ? c.orientation : null,
  })) : [];
  return { product: typeof data?.product === "string" ? data.product : "", copies: Number.isInteger(data?.copies) ? data.copies : null, components };
}

export function createPrintHandler(deps: PrintDependencies, cors: Record<string, string>) {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { ...cors, "Content-Type": "application/json" },
  });

  async function loadDraft(id: string): Promise<PrintOrder | Response> {
    const order = await deps.getOrder(id);
    if (!order) return json({ error: "Print order not found." }, 404);
    if (!order.universal_key || !order.copies || !order.artwork?.length || !order.delivery_address) return json({ error: "This print order has no reviewable details." }, 409);
    return order;
  }

  /** Reads Mixam's view of the order before anything is sent: billing address on the account and the book specification. */
  async function prepare(order: PrintOrder) {
    const account = await deps.mixam.account();
    if (account.kind !== "ok") return { error: connectionMessage(account) };
    const billing = billingFromAccount(account.data);
    if (!billing) return { error: "Your Mixam account needs a complete default billing address (name, address, province or state, phone and email) before orders can be sent." };
    const specification = await deps.mixam.specification(order.universal_key!);
    if (specification.kind !== "ok") return { error: specification.kind === "rejected" ? "Mixam does not recognise this book specification. Cancel this order and prepare it again with the key from your Mixam quote." : connectionMessage(specification) };
    const summary = describeSpecification(specification.data);
    if (!summary.product) return { error: "Mixam returned an incomplete book specification." };
    if (summary.copies !== null && summary.copies !== order.copies) return { error: "Mixam reads a different number of copies from this specification. Cancel this order and prepare it again." };
    return { billing, summary };
  }

  async function send(order: PrintOrder, userId: string) {
    if (!["awaiting_review", "failed"].includes(order.status)) return json({ error: "This order has already been sent or is no longer awaiting review." }, 409);
    const paymentMethod = order.mode === "live" ? deps.livePaymentMethod() : "TEST_ORDER";
    if (!paymentMethod) return json({ error: "Paid printing has not been switched on. Only test orders can be sent." }, 409);
    const prepared = await prepare(order);
    if ("error" in prepared) return json({ error: prepared.error }, 409);

    const key = deps.randomKey();
    const claimed = await deps.claimForSend(order.id, userId, await sha256Hex(key));
    if (!claimed) return json({ error: "This order has already been sent or is no longer awaiting review." }, 409);
    const payload = buildOrderPayload({ ...claimed, universal_key: claimed.universal_key!, copies: claimed.copies!, artwork: claimed.artwork!, delivery_address: claimed.delivery_address! },
      { product: prepared.summary.product, billing: prepared.billing, callbackUrl: deps.callbackUrl(order.id, key), paymentMethod });

    let result: MixamResult;
    try { result = await deps.mixam.createOrder(payload); } catch { result = { kind: "unavailable" }; }
    const created = result.kind === "ok" && typeof result.data?.order?.id === "string" && result.data.order.id ? result.data.order : null;
    if (created) {
      await deps.update(order.id, "submitting", {
        status: "submitted", provider_order_id: String(created.id).slice(0, 80),
        provider_order_number: created.orderNumber === undefined ? null : String(created.orderNumber).slice(0, 40),
        provider_status: typeof created.orderStatus === "string" ? created.orderStatus.slice(0, 20) : null,
        provider_status_reason: null, failure_category: null, provider_checked_at: new Date(deps.now()).toISOString(),
      });
      return json({ outcome: "submitted" });
    }
    if (result.kind === "rejected" || result.kind === "credentials" || result.kind === "not_configured") {
      // Mixam answered and did not create the order, so it is safe to correct and send again.
      await deps.update(order.id, "submitting", {
        status: "failed", failure_category: result.kind === "rejected" ? "rejected" : "sign_in",
        provider_status_reason: result.kind === "rejected" ? `Mixam did not accept the order (${result.status})${result.message ? `: ${result.message}` : "."}` : connectionMessage(result),
      });
      return json({ outcome: "failed", error: "Mixam did not accept the order. Nothing was created. See the order for the reason." }, 502);
    }
    // No clear answer: the order may or may not exist at Mixam. Never resend blindly.
    await deps.update(order.id, "submitting", { status: "needs_review", failure_category: "uncertain", provider_status_reason: "Mixam did not give a clear answer. Check with Mixam before sending again." });
    return json({ outcome: "needs_review", error: "Mixam did not give a clear answer, so this order may or may not exist there. Use Check with Mixam before doing anything else." }, 502);
  }

  async function refresh(order: PrintOrder) {
    const checked = new Date(deps.now()).toISOString();
    if (order.status === "submitted" && order.provider_order_id) {
      const result = await deps.mixam.orderStatus(order.provider_order_id);
      if (result.kind !== "ok") return json({ error: connectionMessage(result) }, 502);
      const summary = summarizeStatus(result.data);
      if (!summary) return json({ error: "Mixam returned a status this site does not recognise." }, 502);
      await deps.update(order.id, "submitted", { ...summary, provider_checked_at: checked });
      return json({ outcome: "updated" });
    }
    if (order.status === "needs_review" || order.status === "submitting") {
      const result = await deps.mixam.accountOrders();
      if (result.kind !== "ok") return json({ error: connectionMessage(result) }, 502);
      const match = (Array.isArray(result.data?.orders) ? result.data.orders : []).find((o: any) => o?.externalMetadata?.externalOrderId === externalOrderId(order.id) && typeof o?.id === "string");
      if (match) {
        await deps.update(order.id, order.status, {
          status: "submitted", provider_order_id: String(match.id).slice(0, 80), failure_category: null, provider_status_reason: null,
          provider_order_number: match.orderNumber === undefined ? null : String(match.orderNumber).slice(0, 40),
          provider_status: typeof match.orderStatus === "string" ? match.orderStatus.slice(0, 20) : null, provider_checked_at: checked,
        });
        return json({ outcome: "found" });
      }
      const sentAt = order.submitted_at ? Date.parse(order.submitted_at) : NaN;
      if (Number.isFinite(sentAt) && deps.now() - sentAt > RECONCILE_WAIT_MS) {
        await deps.update(order.id, order.status, { status: "failed", failure_category: "not_received", provider_status_reason: "Mixam has no record of this order. It can be reviewed and sent again.", provider_checked_at: checked });
        return json({ outcome: "not_received" });
      }
      await deps.update(order.id, order.status, { provider_checked_at: checked });
      return json({ outcome: "waiting", message: "Mixam has no record of this order yet. Check again in 15 minutes before sending it again." });
    }
    return json({ error: "This order has not been sent to Mixam." }, 409);
  }

  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    try {
      const authorization = await deps.authorize(request);
      if (authorization.result !== "admin") return json({ error: authorization.result === "unauthorized" ? "Sign in required" : "Administrator access required" }, authorization.result === "unauthorized" ? 401 : 403);
      const text = await request.text();
      if (text.length > 8192) return json({ error: "Request too large" }, 400);
      let body;
      try { body = JSON.parse(text); } catch { return json({ error: "Invalid request" }, 400); }
      const allowed = body && !Array.isArray(body) && typeof body === "object" && typeof body.action === "string" ? ACTIONS[body.action] : undefined;
      if (!allowed || Object.keys(body).some(key => key !== "action" && !allowed.includes(key))) return json({ error: "Unknown print request." }, 400);
      if (allowed.includes("id") && (typeof body.id !== "string" || !UUID.test(body.id))) return json({ error: "Unknown print order." }, 400);

      switch (body.action) {
        case "status": {
          const configured = deps.configured();
          return json({ ...configured, liveOrdersEnabled: deps.livePaymentMethod() !== null, productFamily: "Dan & Daria books",
            submissionEnabled: configured.regionConfigured && (configured.tokenConfigured || configured.loginConfigured) });
        }
        case "orders": return json({ orders: await deps.orders() });
        case "check": {
          const account = await deps.mixam.account();
          return json({ connection: account.kind === "ok" ? "connected" : account.kind, billingAddressReady: account.kind === "ok" && billingFromAccount(account.data) !== null,
            message: account.kind === "ok" ? null : connectionMessage(account) });
        }
        case "create_draft": {
          const parsed = parseDraft(body.draft);
          if ("errors" in parsed) return json({ error: "Please correct the highlighted details.", fields: parsed.errors }, 400);
          if (parsed.draft.mode === "live" && !deps.livePaymentMethod()) return json({ error: "Paid printing has not been switched on. Prepare a test order instead." }, 409);
          const order = await deps.insertDraft(parsed.draft, authorization.userId);
          return json({ id: order.id }, 201);
        }
        case "cancel": {
          const order = await deps.getOrder(body.id);
          if (!order) return json({ error: "Print order not found." }, 404);
          if (!["awaiting_review", "failed"].includes(order.status) || !(await deps.update(order.id, order.status, { status: "cancelled" }))) {
            return json({ error: "Only orders that have not been sent can be cancelled here. Cancel sent orders in your Mixam account." }, 409);
          }
          return json({ outcome: "cancelled" });
        }
        case "preview": {
          const order = await loadDraft(body.id);
          if (order instanceof Response) return order;
          const prepared = await prepare(order);
          if ("error" in prepared) return json({ ready: false, message: prepared.error });
          return json({ ready: true, specification: prepared.summary, billingAddress: prepared.billing, paymentMethod: order.mode === "live" ? deps.livePaymentMethod() : "TEST_ORDER" });
        }
        case "send": {
          if (body.confirmed !== true) return json({ error: "Confirm that you have reviewed this order before sending it." }, 400);
          const order = await loadDraft(body.id);
          if (order instanceof Response) return order;
          return await send(order, authorization.userId);
        }
        case "refresh": {
          const order = await deps.getOrder(body.id);
          if (!order) return json({ error: "Print order not found." }, 404);
          return await refresh(order);
        }
      }
      return json({ error: "Unknown print request." }, 400);
    } catch {
      return json({ error: "Unable to complete the print request. Please try again." }, 503);
    }
  };
}
