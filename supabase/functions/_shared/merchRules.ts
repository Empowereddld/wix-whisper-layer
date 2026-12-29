// Rules for merch sold on this site and printed by Gelato. No outside packages, so the
// same code runs in the functions and in the website tests.
import { COPIES_MESSAGE, findBundle, tooManyCopies } from "./merchBundles.ts";
import { needsPageCount, sidesFor, templateFor, validPageCount } from "./merchTemplates.ts";

const EU = ["AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE"];
/** Each shop region and the delivery countries it covers. */
export const REGION_COUNTRIES: Record<string, string[]> = { CA: ["CA"], US: ["US"], GB: ["GB"], IE: EU, AU: ["AU"], NZ: ["NZ"] };
const STATE_REQUIRED = new Set(["US", "CA", "AU"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

export type CartLine = { variantId: string; quantity: number };
export type Address = { firstName: string; lastName: string; email: string; phone: string | null; addressLine1: string; addressLine2: string | null; city: string; state: string | null; postCode: string; country: string };
export type Variant = { id: string; product_id: string; title: string; product_uid: string; prices: Record<string, { amount: number; currency: string }>; print_ready: boolean; product_title: string; artwork: SavedArtwork | null };
export type StoredFile = { type: string; path: string; sha256: string; bytes: number };
export type SavedArtwork = { product_uid: string | null; page_count: number | null; files: StoredFile[]; design_id?: string | null };
/** The exact artwork an order was paid with: stored files, or one design saved in our Gelato account. Later replacements cannot alter a paid order. */
export type PinnedArtwork = { files: StoredFile[]; designId?: string; pageCount: number | null };
export type PricedLine = { variantId: string; productUid: string; title: string; variantTitle: string; quantity: number; unitAmount: number; artwork?: PinnedArtwork;
  /** A set sold at one price: the items printed for each set, with their artwork pinned. The line itself has nothing to print. */
  contents?: PrintLine[] };
export type PrintLine = Pick<PricedLine, "variantId" | "productUid" | "title" | "quantity" | "artwork">;
export type Failure = { errors: Record<string, string> };

/** Cart from the browser: only option ids and quantities are read, never prices. */
export function parseCart(input: unknown): CartLine[] | Failure {
  if (!Array.isArray(input) || input.length < 1 || input.length > 20) return { errors: { items: "Your cart is empty." } };
  const merged = new Map<string, number>();
  for (const raw of input) {
    const item = (raw || {}) as Record<string, unknown>;
    if (!isUuid(item.variantId) || !Number.isInteger(item.quantity) || (item.quantity as number) < 1) return { errors: { items: "Your cart could not be read. Please refresh and try again." } };
    merged.set(item.variantId.toLowerCase(), (merged.get(item.variantId.toLowerCase()) || 0) + (item.quantity as number));
  }
  const cart = [...merged].map(([variantId, quantity]) => ({ variantId, quantity }));
  return tooManyCopies(cart) ? { errors: { items: COPIES_MESSAGE } } : cart;
}

export function parseAddress(input: unknown, region: string): Address | Failure {
  const a = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const errors: Record<string, string> = {};
  const field = (key: string, label: string, max: number, required = true) => {
    const value = typeof a[key] === "string" ? (a[key] as string).replace(/[\u0000-\u001f\u007f]/g, " ").trim() : "";
    if (!value && required) errors[key] = `Enter ${label}.`;
    else if ([...value].length > max) errors[key] = `${label[0].toUpperCase()}${label.slice(1)} is too long.`;
    return value || null;
  };
  const country = typeof a.country === "string" ? a.country.toUpperCase() : "";
  if (!(REGION_COUNTRIES[region] || []).includes(country)) errors.country = "Choose a delivery country for your selected region.";
  const address = {
    firstName: field("firstName", "your first name", 60), lastName: field("lastName", "your last name", 60),
    email: field("email", "your email address", 254), phone: field("phone", "phone number", 30, false),
    addressLine1: field("addressLine1", "your street address", 120), addressLine2: field("addressLine2", "address line 2", 120, false),
    city: field("city", "your town or city", 80), state: field("state", "your state or province", 60, STATE_REQUIRED.has(country)),
    postCode: field("postCode", "your postal code", 20), country,
  };
  if (address.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address.email)) errors.email = "Enter a valid email address.";
  if (address.phone && !/^[0-9+() .-]{6,30}$/.test(address.phone)) errors.phone = "Enter a valid phone number, or leave it empty.";
  return Object.keys(errors).length ? { errors } : address as Address;
}

/** Artwork counts only when it was checked against this option's current Gelato product, with a page count for books. */
export function pinArtwork(variant: Pick<Variant, "print_ready" | "product_uid" | "artwork">): PinnedArtwork | null {
  const a = variant.artwork;
  if (!variant.print_ready || !a || a.product_uid !== variant.product_uid || !Array.isArray(a.files)) return null;
  const pageCount = needsPageCount(variant.product_uid) ? a.page_count : null;
  if (a.design_id) {
    // A design stands in for files, only on products whose print format is known here, and never alongside files.
    if (!isUuid(a.design_id) || a.files.length || !(templateFor(variant.product_uid) || sidesFor(variant.product_uid)) || a.page_count !== pageCount) return null;
    return needsPageCount(variant.product_uid) && !validPageCount(pageCount) ? null : { files: [], designId: a.design_id, pageCount };
  }
  if (!a.files.length) return null;
  if (a.files.some(f => !f?.type || !f.path || !f.sha256 || !(f.bytes > 0))) return null;
  if (needsPageCount(variant.product_uid) && !validPageCount(a.page_count)) return null;
  // A two-sided shirt must never be sold, or printed, with one of its sides missing.
  const sides = sidesFor(variant.product_uid)?.sides;
  if (sides && (a.files.length !== sides.length || sides.some(side => a.files.filter(f => f.type === side).length !== 1))) return null;
  return { files: a.files.map(({ type, path, sha256, bytes }) => ({ type, path, sha256, bytes })), pageCount };
}

/** Prices come only from the saved catalogue for the chosen region. */
export function priceCart(cart: CartLine[], variants: Variant[], region: string):
  { lines: PricedLine[]; subtotal: number; currency: string } | { problem: "unavailable" | "not_ready" | "not_in_region" } {
  const lines: PricedLine[] = [];
  let currency = "";
  for (const line of cart) {
    const bundle = findBundle(line.variantId);
    if (bundle) {
      const price = Object.keys(bundle.prices).includes(region) ? bundle.prices[region] : null;
      if (!price) return { problem: "not_in_region" };
      if (currency && currency !== price.currency) return { problem: "unavailable" };
      const contents: PrintLine[] = [];
      // One unavailable book makes the whole set unavailable: a set is never sold short.
      for (const id of bundle.contents) {
        const variant = variants.find(v => v.id === id);
        if (!variant || !variant.prices?.[region]) return { problem: "unavailable" };
        const artwork = pinArtwork(variant);
        if (!artwork) return { problem: "not_ready" };
        contents.push({ variantId: id, productUid: variant.product_uid, title: variant.product_title, quantity: 1, artwork });
      }
      currency = price.currency;
      lines.push({ variantId: bundle.id, productUid: "", title: bundle.title, variantTitle: bundle.variantTitle, quantity: line.quantity, unitAmount: price.amount, contents });
      continue;
    }
    const variant = variants.find(v => v.id === line.variantId);
    const price = variant?.prices?.[region];
    if (!variant || !price || !Number.isInteger(price.amount) || price.amount <= 0) return { problem: "unavailable" };
    if (currency && currency !== price.currency) return { problem: "unavailable" };
    const artwork = pinArtwork(variant);
    if (!artwork) return { problem: "not_ready" };
    currency = price.currency;
    lines.push({ variantId: variant.id, productUid: variant.product_uid, title: variant.product_title, variantTitle: variant.title, quantity: line.quantity, unitAmount: price.amount, artwork });
  }
  return { lines, subtotal: lines.reduce((sum, l) => sum + l.unitAmount * l.quantity, 0), currency };
}

/** What Gelato prints for these lines: sets become their items, and copies of the same item are printed as one line. */
export function printLines(lines: PricedLine[]): PrintLine[] {
  const merged = new Map<string, PrintLine>();
  for (const line of lines) for (const item of line.contents ?? [line]) {
    const quantity = line.contents ? item.quantity * line.quantity : item.quantity;
    const same = merged.get(item.variantId);
    merged.set(item.variantId, same ? { ...same, quantity: same.quantity + quantity } : { ...item, quantity });
  }
  return [...merged.values()];
}

/** Gelato's cheapest standard delivery for the whole cart, plus its surcharges, in minor units. */
export function pickShipment(quote: unknown, currency: string): { amount: number; methodUid: string | null; minDays: number | null; maxDays: number | null } | null {
  const quotes = (quote as { quotes?: unknown[] })?.quotes;
  if (!Array.isArray(quotes) || !quotes.length) return null;
  let total = 0, minDays: number | null = null, maxDays: number | null = null, methodUid: string | null = null;
  for (const raw of quotes) {
    const q = raw as Record<string, any>;
    const priced = (Array.isArray(q.shipmentMethods) ? q.shipmentMethods : [])
      .filter((m: any) => typeof m?.price === "number" && m.price >= 0 && m.currency === currency && typeof m.shipmentMethodUid === "string");
    const standard = priced.filter((m: any) => m.type === "normal");
    const best = (standard.length ? standard : priced).sort((a: any, b: any) => a.price - b.price)[0];
    if (!best) return null;
    total += best.price;
    for (const extra of [q.carrierSurcharge, q.territorySurcharge]) {
      if (extra && typeof extra.price === "number") { if (extra.currency !== currency) return null; total += extra.price; }
    }
    methodUid = best.shipmentMethodUid;
    if (typeof best.minDeliveryDays === "number") minDays = minDays === null ? best.minDeliveryDays : Math.min(minDays, best.minDeliveryDays);
    if (typeof best.maxDeliveryDays === "number") maxDays = maxDays === null ? best.maxDeliveryDays : Math.max(maxDays, best.maxDeliveryDays);
  }
  // A cart split across print sites has no single delivery method, so Gelato chooses the cheapest for each part.
  return { amount: Math.round(total * 100), methodUid: quotes.length === 1 ? methodUid : null, minDays, maxDays };
}

export const quoteBody = (reference: string, currency: string, address: Address, lines: PricedLine[]) => ({
  orderReferenceId: reference, customerReferenceId: reference, currency,
  recipient: gelatoAddress(address),
  products: printLines(lines).map((l, i) => ({ itemReferenceId: String(i), productUid: l.productUid, quantity: l.quantity, ...pages(l) })),
});
const pages = (l: PrintLine) => l.artwork?.pageCount ? { pageCount: l.artwork.pageCount } : {};

const gelatoAddress = (a: Address) => ({
  country: a.country, firstName: a.firstName, lastName: a.lastName, addressLine1: a.addressLine1,
  ...(a.addressLine2 ? { addressLine2: a.addressLine2 } : {}), city: a.city, ...(a.state ? { state: a.state } : {}),
  postCode: a.postCode, email: a.email, ...(a.phone ? { phone: a.phone } : {}),
});

export type MerchOrder = {
  id: string; status: string; currency: string; total_amount: number; stripe_session_id: string | null;
  items: PricedLine[]; shipping_address: Address; shipment_method_uid: string | null; gelato_order_id: string | null; updated_at?: string;
};
export type PrintFile = { type: string; url: string };

/** The order reference is fixed per order, so sending twice can never create two Gelato orders. */
export const gelatoReference = (orderId: string) => `EDLD-M-${orderId}`;

export function buildGelatoOrder(order: MerchOrder, files: Record<string, PrintFile[]>) {
  return {
    orderType: "order", orderReferenceId: gelatoReference(order.id), customerReferenceId: order.id, currency: order.currency,
    items: printLines(order.items).map((l, i) => ({ itemReferenceId: String(i), productUid: l.productUid, ...(l.artwork?.designId ? { designId: l.artwork.designId } : { files: files[l.variantId] }), quantity: l.quantity, ...pages(l) })),
    ...(order.shipment_method_uid ? { shipmentMethodUid: order.shipment_method_uid } : {}),
    shippingAddress: gelatoAddress(order.shipping_address),
  };
}

export type GelatoAnswer = { kind: "ok"; data: any } | { kind: "refused" } | { kind: "unclear" };
export type FulfilDeps = {
  getOrder: (id: string) => Promise<MerchOrder | null>;
  /** Changes an order only when it is still in the expected state; true when this caller made the change. */
  transition: (id: string, from: string, patch: Record<string, unknown>) => Promise<boolean>;
  /** Short-lived links for the stored files pinned to these lines; lines printed from a Gelato design have none. */
  printFiles: (lines: PrintLine[]) => Promise<Record<string, PrintFile[]>>;
  gelatoCreate: (payload: unknown) => Promise<GelatoAnswer>;
};

/** Sends a paid order to Gelato. The caller must already hold the order in the "paid" state. */
export async function sendToGelato(deps: FulfilDeps, order: MerchOrder): Promise<string> {
  const finish = async (status: string, patch: Record<string, unknown> = {}) => { await deps.transition(order.id, "paid", { status, ...patch }); return status; };
  const lines = printLines(order.items);
  const files = await deps.printFiles(lines).catch(() => null);
  if (!files || lines.some(l => !l.artwork?.designId && !files[l.variantId]?.length)) return finish("send_failed", { failure_category: "artwork_missing" });
  const answer = await deps.gelatoCreate(buildGelatoOrder(order, files));
  if (answer.kind === "refused") return finish("send_failed", { failure_category: "gelato_refused" });
  if (answer.kind === "unclear" || typeof answer.data?.id !== "string") return finish("needs_review", { failure_category: "no_clear_answer" });
  return recordPlaced(deps, order.id, answer.data);
}

/** Saves the order Gelato holds for us. */
export async function recordPlaced(deps: FulfilDeps, orderId: string, data: any): Promise<string> {
  const placed = data.orderType === "order" && !/cancel/i.test(String(data.fulfillmentStatus || ""));
  const status = placed ? "sent" : "needs_review";
  await deps.transition(orderId, "paid", {
    status, gelato_order_id: data.id, gelato_order_type: String(data.orderType || "").slice(0, 40),
    gelato_status: String(data.fulfillmentStatus || "").slice(0, 60), failure_category: placed ? null : "not_placed",
  });
  return status;
}

type PaidSession = { id: string; mode?: string | null; status?: string | null; payment_status?: string | null; amount_total?: number | null; currency?: string | null; metadata?: Record<string, string> | null; payment_intent?: unknown };
export type FulfilResult = { kind: "pending" } | { kind: "invalid" } | { kind: "ok"; order: MerchOrder; sentNow: boolean };

/** Records a paid merch checkout exactly once, whichever of Stripe's notice or the customer's return arrives first. */
export async function fulfilMerchSession(deps: FulfilDeps, session: PaidSession): Promise<FulfilResult> {
  if (session.mode === "payment" && (session.status === "open" || (session.status === "complete" && session.payment_status === "unpaid"))) return { kind: "pending" };
  if (session.mode !== "payment" || session.status !== "complete" || session.payment_status !== "paid") return { kind: "invalid" };
  const orderId = session.metadata?.kind === "merch" ? session.metadata.order_id : null;
  if (!isUuid(orderId)) return { kind: "invalid" };
  const order = await deps.getOrder(orderId);
  if (!order || order.stripe_session_id !== session.id || session.amount_total !== order.total_amount ||
    (session.currency || "").toLowerCase() !== order.currency.toLowerCase()) return { kind: "invalid" };
  if (order.status !== "awaiting_payment") return { kind: "ok", order, sentNow: false };
  const paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent as { id?: string } | null)?.id ?? null;
  const claimed = await deps.transition(order.id, "awaiting_payment", { status: "paid", paid_at: new Date().toISOString(), stripe_payment_intent_id: paymentIntent, financial_status: "paid" });
  if (!claimed) return { kind: "ok", order, sentNow: false };
  await sendToGelato(deps, { ...order, status: "paid" });
  return { kind: "ok", order, sentNow: true };
}

/** What the admin page shows from Gelato's order record. */
export function summarizeGelato(data: any) {
  const packages = Array.isArray(data?.shipment?.packages) ? data.shipment.packages : [];
  return {
    gelato_status: String(data?.fulfillmentStatus || "").slice(0, 60) || null,
    gelato_order_type: String(data?.orderType || "").slice(0, 40) || null,
    tracking: packages.map((p: any) => ({ code: typeof p?.trackingCode === "string" ? p.trackingCode.slice(0, 100) : null, url: typeof p?.trackingUrl === "string" && p.trackingUrl.startsWith("https://") ? p.trackingUrl.slice(0, 500) : null }))
      .filter((t: { code: string | null; url: string | null }) => t.code || t.url).slice(0, 10),
  };
}
