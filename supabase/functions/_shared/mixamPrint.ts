// Pure Mixam print-order rules shared by the administrator handler and the status callback.
// Contract: Mixam Public API (OpenAPI 3.1, /v3/api-docs/public). No network or environment access here.

export const MIXAM_HOSTS: Record<string, string> = {
  CA: "https://mixam.ca", US: "https://mixam.com", UK: "https://mixam.co.uk", GB: "https://mixam.co.uk",
  AU: "https://mixam.com.au", DE: "https://mixam.de", IE: "https://mixam.ie", JP: "https://mixam.jp",
};
const HOST_ALIASES: Record<string, string> = { CANADA: "CA", USA: "US", COM: "US", "UNITED STATES": "US", "UNITED KINGDOM": "UK", AUSTRALIA: "AU", GERMANY: "DE", IRELAND: "IE", JAPAN: "JP" };

export function mixamHost(region: string | undefined | null): string | null {
  const value = (region || "").trim().toUpperCase().replace(/^HTTPS?:\/\//, "").replace(/^WWW\./, "").replace(/\/.*$/, "");
  if (!value) return null;
  const byDomain = Object.values(MIXAM_HOSTS).find(host => host.toUpperCase() === `HTTPS://${value}`);
  return byDomain || MIXAM_HOSTS[HOST_ALIASES[value] || value] || null;
}

export type MixamResult<T = any> =
  | { kind: "ok"; data: T }
  | { kind: "not_configured" }
  | { kind: "credentials" }
  | { kind: "rejected"; status: number; message: string }
  | { kind: "unavailable" };

export type Address = {
  firstName: string; lastName: string; company?: string; line1: string; line2?: string; town: string;
  county: string; postcode: string; country: string; phoneNumber: string; emailAddress: string;
};
export type Draft = {
  product_label: string; universal_key: string; sub_product_id: number; copies: number; mode: "test" | "live";
  artwork: { name: string; url: string }[]; delivery_address: Address;
};

const KEY = /^(\d{1,6})~(\d{1,4}-[A-Za-z0-9{}+\-.,_]{3,400})$/;

/** Accepts a Mixam universal key ("100~1-bd{...}") or a Mixam quote link that carries one. The leading number is the copy count. */
export function parseSpecificationKey(input: unknown): { rest: string; subProductId: number | null } | null {
  if (typeof input !== "string") return null;
  let key = input.trim();
  let subProductId: number | null = null;
  if (/^https?:\/\//i.test(key) || key.startsWith("/")) {
    try {
      const url = new URL(key, "https://mixam.ca");
      key = url.searchParams.get("universalKey") || "";
      const sub = url.searchParams.get("subProductId");
      if (sub && /^\d{1,6}$/.test(sub)) subProductId = Number(sub);
    } catch { return null; }
  }
  const match = KEY.exec(key);
  return match ? { rest: match[2], subProductId } : null;
}

const text = (value: unknown, max: number) => typeof value === "string" && value.trim().length > 0 && value.trim().length <= max ? value.trim() : null;
const optional = (value: unknown, max: number) => value === undefined || value === null || value === "" ? "" : typeof value === "string" && value.trim().length <= max ? value.trim() : null;

function fileUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2000) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname.includes(".")) return null;
    return url.toString();
  } catch { return null; }
}

/** Validates an administrator's order draft. Returns plain-language field errors. */
export function parseDraft(input: unknown): { ok: true; draft: Draft } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const body = (input && typeof input === "object" && !Array.isArray(input) ? input : {}) as Record<string, unknown>;
  const address = (body.delivery && typeof body.delivery === "object" && !Array.isArray(body.delivery) ? body.delivery : {}) as Record<string, unknown>;

  const label = text(body.product_label, 120);
  if (!label) errors.product_label = "Enter the book title (up to 120 characters).";
  const spec = parseSpecificationKey(body.specification);
  if (!spec) errors.specification = "Paste the Mixam specification key or quote link for this book.";
  const copies = Number(body.copies);
  if (!Number.isInteger(copies) || copies < 1 || copies > 10000) errors.copies = "Copies must be a whole number from 1 to 10,000.";
  let sub = spec?.subProductId ?? 0;
  if (body.sub_product_id !== undefined && body.sub_product_id !== null && body.sub_product_id !== "") sub = Number(body.sub_product_id);
  if (!Number.isInteger(sub) || sub < 0 || sub > 100100) errors.sub_product_id = "The Mixam sub-product number must be 0 or a number Mixam gave you.";
  const cover = fileUrl(body.cover_url), inside = fileUrl(body.body_url);
  if (!cover) errors.cover_url = "Enter a secure (https) link to the cover PDF.";
  if (!inside) errors.body_url = "Enter a secure (https) link to the inside pages PDF.";
  const mode = body.mode === undefined ? "test" : body.mode;
  if (mode !== "test" && mode !== "live") errors.mode = "Choose a test order or a paid order.";

  const required: [keyof Address, number, string][] = [
    ["firstName", 60, "first name"], ["lastName", 60, "last name"], ["line1", 120, "address"], ["town", 80, "town or city"],
    ["county", 80, "province or state"], ["postcode", 16, "postal code"],
  ];
  const delivery = {} as Address;
  for (const [field, max, name] of required) {
    const value = text(address[field], max);
    if (!value) errors[`delivery.${field}`] = `Enter the ${name}.`; else delivery[field] = value;
  }
  for (const [field, max] of [["company", 100], ["line2", 120]] as const) {
    const value = optional(address[field], max);
    if (value === null) errors[`delivery.${field}`] = "This is too long."; else if (value) delivery[field] = value;
  }
  const country = typeof address.country === "string" ? address.country.trim().toUpperCase() : "";
  if (!/^[A-Z]{2}$/.test(country)) errors["delivery.country"] = "Use the two-letter country code, such as CA or US."; else delivery.country = country;
  const phone = text(address.phoneNumber, 25);
  if (!phone || !/^\+?[0-9 ()\-.]{6,25}$/.test(phone)) errors["delivery.phoneNumber"] = "Enter a phone number with its country code."; else delivery.phoneNumber = phone;
  const email = text(address.emailAddress, 254);
  if (!email || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) errors["delivery.emailAddress"] = "Enter a valid email address."; else delivery.emailAddress = email;

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, draft: {
    product_label: label!, universal_key: `${copies}~${spec!.rest}`, sub_product_id: sub, copies, mode: mode as "test" | "live",
    artwork: [{ name: "cover.pdf", url: cover! }, { name: "body.pdf", url: inside! }], delivery_address: delivery,
  } };
}

/** Mixam's saved billing address (GET /api/public/user) mapped to the order contract; null when anything required is missing. */
export function billingFromAccount(user: any): Address | null {
  const book = user?.addressBook;
  const source = book?.defaultBillingAddress || (Array.isArray(book?.addresses) ? book.addresses.find((a: any) => a?.id && a.id === book.defaultBillingAddressId) : null);
  if (!source) return null;
  const pick = (value: unknown) => typeof value === "string" && value.trim() ? value.trim() : "";
  const address: Address = {
    firstName: pick(source.firstName), lastName: pick(source.lastName), line1: pick(source.line1), town: pick(source.town),
    county: pick(source.county), postcode: pick(source.postcode), country: pick(source.country).toUpperCase(),
    phoneNumber: pick(source.phone), emailAddress: pick(source.email) || pick(user?.email),
  };
  if (pick(source.company)) address.company = pick(source.company);
  if (pick(source.line2)) address.line2 = pick(source.line2);
  const complete = address.firstName && address.lastName && address.line1 && address.town && address.county && address.postcode
    && /^[A-Z]{2}$/.test(address.country) && address.phoneNumber && address.emailAddress;
  return complete ? address : null;
}

export const externalOrderId = (id: string) => `EDLD-${id}`;
export const externalItemId = (id: string) => `EDLD-${id}-1`;

type OrderRow = { id: string; universal_key: string; sub_product_id: number; copies: number; artwork: { name: string; url: string }[]; delivery_address: Address };

/** CreateOrderRequest for POST /api/public/orders. */
export function buildOrderPayload(order: OrderRow, options: { product: string; billing: Address; callbackUrl: string; paymentMethod: "TEST_ORDER" | "CARD_ON_FILE" | "ACCOUNT" }) {
  return {
    metadata: { externalOrderId: externalOrderId(order.id), statusCallbackUrl: options.callbackUrl },
    orderItems: [{
      product: options.product, subProductId: order.sub_product_id, quoteType: "QUOTE", universalKey: order.universal_key,
      assets: order.artwork.map(file => ({ name: file.name, url: file.url })),
      metadata: { externalItemId: externalItemId(order.id), itemSource: "API" },
    }],
    billingAddress: options.billing, invoiceAddress: options.billing,
    deliveries: [{ address: order.delivery_address, itemDeliveryDetails: [{ itemId: externalItemId(order.id), copies: order.copies }] }],
    plainPackaging: false, paymentMethod: options.paymentMethod,
  };
}

const STATUSES = ["INIT", "PENDING", "RIPE", "ONHOLD", "LOCKED", "PROOF", "CONFIRMED", "INPRODUCTION", "ACCEPTED", "DISPATCHED", "CLOSED", "CANCELED"];
const clip = (value: unknown, max: number) => typeof value === "string" ? value.replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, max) : "";
const trackingUrl = (value: unknown) => { try { const url = new URL(String(value)); return url.protocol === "https:" || url.protocol === "http:" ? url.toString().slice(0, 500) : ""; } catch { return ""; } };

/** Reduces an OrderStatusResponse (or signed webhook body) to the bounded fields the ledger stores. */
export function summarizeStatus(response: any): { provider_status: string; provider_status_reason: string | null; provider_issues: unknown[]; tracking: unknown[] } | null {
  const status = typeof response?.status === "string" ? response.status.toUpperCase() : "";
  if (!STATUSES.includes(status)) return null;
  const issues: unknown[] = [];
  for (const item of Array.isArray(response.items) ? response.items : []) {
    for (const error of Array.isArray(item?.errors) ? item.errors : []) {
      if (issues.length >= 20) break;
      issues.push({ file: clip(error?.filename, 120), page: Number.isInteger(error?.page) ? error.page : null, message: clip(error?.message, 300) });
    }
  }
  const tracking: unknown[] = [];
  for (const shipment of Array.isArray(response.shipments) ? response.shipments.slice(0, 10) : []) {
    tracking.push({ courier: clip(shipment?.courier, 60), number: clip(shipment?.consignmentNumber, 80), url: trackingUrl(shipment?.trackingUrl) });
  }
  return { provider_status: status, provider_status_reason: clip(response.statusReason, 300) || null, provider_issues: issues, tracking };
}

const hex = (buffer: ArrayBuffer) => Array.from(new Uint8Array(buffer)).map(byte => byte.toString(16).padStart(2, "0")).join("");
export async function sha256Hex(value: string) { return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))); }
export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** X-Mixam-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.rawBody">; valid when any v1 matches and t is within five minutes. */
export async function verifyMixamSignature(secret: string, header: string | null, rawBody: string, nowSeconds: number, toleranceSeconds = 300) {
  if (!secret || !header) return false;
  let timestamp = "";
  const signatures: string[] = [];
  for (const part of header.split(",")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    const name = part.slice(0, index).trim(), value = part.slice(index + 1).trim();
    if (name === "t") timestamp = value; else if (name === "v1") signatures.push(value);
  }
  if (!/^\d{1,12}$/.test(timestamp) || !signatures.length) return false;
  if (Math.abs(nowSeconds - Number(timestamp)) > toleranceSeconds) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${rawBody}`)));
  return signatures.some(signature => safeEqual(signature, expected));
}
