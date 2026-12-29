// Runs the real checkout and payment-notice code offline: every network call goes to the fake services below.
// deno test --no-lock --node-modules-dir=none --allow-env --deny-net --cached-only supabase/functions/stripe-webhook/merch_test.ts
// deno-lint-ignore-file no-explicit-any
import { assert, assertEquals } from "jsr:@std/assert@1";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { PDFDocument, StandardFonts } from "npm:pdf-lib@1.17.1";
import { readPdf } from "../merch-artwork/pdf.ts";

const VARIANT = "0354d006-bbc7-4581-a319-dca07d19f5cb", ORDER = "11111111-1111-4111-8111-111111111111", SESSION = "cs_test_1234567890";
const UID = "photobooks-softcover_test", SECRET = "whsec_offline";
const FILE = { type: "default", path: `${VARIANT}/${"a".repeat(64)}/default.pdf`, sha256: "a".repeat(64), bytes: 1234 };
for (const [key, value] of Object.entries({ SUPABASE_URL: "https://db.test", SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "service", STRIPE_SECRET_KEY: "sk_test_offline", STRIPE_WEBHOOK_SECRET: SECRET, GELATO_API_KEY: "offline", CRON_SECRET: "offline" })) Deno.env.set(key, value);

let ready = true, bucketPublic = false, storedBytes = 1234, printReady = true, signFails = false;
let order: any = null, sessionForm: URLSearchParams | null = null, gelatoOrders: any[] = [], quotes: any[] = [];
let expiry: number[] = [];
const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
const paidSession = () => ({ id: SESSION, object: "checkout.session", mode: "payment", status: "complete", payment_status: "paid", currency: "usd", amount_total: order.total_amount, metadata: { kind: "merch", order_id: ORDER }, payment_intent: "pi_1" });

globalThis.fetch = async (input: any, init?: RequestInit) => {
  const request = new Request(input, init);
  const url = new URL(request.url), at = `${request.method} ${url.host}${url.pathname}`;
  const text = request.body ? await request.text() : "";
  if (at === "POST order.gelatoapis.com/v4/orders:quote") { quotes.push(JSON.parse(text)); return reply({ quotes: [{ shipmentMethods: [{ shipmentMethodUid: "ground", type: "normal", price: 6.99, currency: "USD" }] }] }); }
  if (at === "POST order.gelatoapis.com/v4/orders") { gelatoOrders.push(JSON.parse(text)); return reply({ id: "gelato-1", orderType: "order", fulfillmentStatus: "created" }); }
  if (at === "POST api.stripe.com/v1/checkout/sessions") { sessionForm = new URLSearchParams(text); return reply({ id: SESSION, url: "https://checkout.stripe.com/c/pay" }); }
  if (at === `GET api.stripe.com/v1/checkout/sessions/${SESSION}`) return reply(paidSession());
  if (at === "GET db.test/storage/v1/bucket/merch-print-files") return reply({ id: "merch-print-files", public: bucketPublic });
  if (at.startsWith("GET db.test/storage/v1/object/info/")) return ready ? reply({ id: "f", name: FILE.path, size: storedBytes }) : reply({ message: "not found" }, 404);
  if (at.startsWith("POST db.test/storage/v1/object/sign/merch-print-files/")) { expiry.push(JSON.parse(text).expiresIn); return signFails ? reply({ message: "no" }, 400) : reply({ signedURL: `/object/sign/merch-print-files/${FILE.path}?token=private` }); }
  if (at === "GET db.test/rest/v1/merch_variants") return reply([{ id: VARIANT, product_id: "p", title: "English / Paperback", product_uid: UID, print_ready: printReady, prices: { US: { amount: 1400, currency: "USD" } }, merch_products: { title: "Theatre", is_active: true }, merch_variant_files: { product_uid: UID, page_count: 30, files: [FILE] } }]);
  if (at.endsWith(" db.test/rest/v1/email_rate_limits")) return reply([], 200, { "content-range": "*/0" });
  if (at === "POST db.test/rest/v1/merch_orders") { order = { id: ORDER, stripe_session_id: null, gelato_order_id: null, ...JSON.parse(text) }; return reply({ id: ORDER }, 201); }
  if (at === "GET db.test/rest/v1/merch_orders") return reply(order);
  if (at === "PATCH db.test/rest/v1/merch_orders") {
    const from = url.searchParams.get("status")?.slice(3);
    if (from && order.status !== from) return reply([]);
    order = { ...order, ...JSON.parse(text) };
    return reply([{ id: ORDER }]);
  }
  throw new Error(`Unexpected call: ${at}`);
};

let webhook!: (request: Request) => Promise<Response>;
const realServe = Deno.serve;
(Deno as any).serve = (handler: any) => { webhook = handler; return {}; };
await import("./index.ts");
(Deno as any).serve = realServe;
const { handler: checkout } = await import("../merch-checkout/index.ts");

const post = (body: unknown) => checkout(new Request("https://x.test", { method: "POST", body: JSON.stringify(body) }));
const cart = { region: "US", items: [{ variantId: VARIANT, quantity: 2, price: 1 }], address: { firstName: "Test", lastName: "Buyer", email: "buyer@example.com", addressLine1: "1 Test St", city: "Brooklyn", state: "NY", postCode: "11203", country: "US" } };
const stripe = new Stripe("sk_test_offline");
async function notice(secret = SECRET) {
  const payload = JSON.stringify({ id: "evt_1", object: "event", type: "checkout.session.completed", data: { object: { id: SESSION } } });
  const signature = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret, cryptoProvider: Stripe.createSubtleCryptoProvider() } as any);
  return webhook(new Request("https://x.test", { method: "POST", headers: { "stripe-signature": signature }, body: payload }));
}
const reset = () => { ready = printReady = true; bucketPublic = signFails = false; storedBytes = 1234; order = sessionForm = null; gelatoOrders = []; quotes = []; expiry = []; };
const options = { sanitizeOps: false, sanitizeResources: false };

Deno.test("quote, pay, repeated payment notices and the return page send one Gelato order", options, async () => {
  reset();
  assertEquals(await (await post({ action: "quote", ...cart })).json(), { currency: "USD", subtotal: 2800, shipping: 699, total: 3499, delivery: { minDays: null, maxDays: null } });
  const pay = await post({ action: "pay", ...cart });
  assertEquals(pay.status, 200);
  assertEquals(quotes[1].products[0].pageCount, 30);
  assertEquals([order.total_amount, order.items[0].unitAmount], [3499, 1400]);
  assertEquals(sessionForm!.get("line_items[0][price_data][unit_amount]"), "1400");
  assert(!sessionForm!.toString().includes("token"));

  assertEquals((await notice("whsec_wrong")).status, 400);
  assertEquals(gelatoOrders.length, 0);
  const [first, second, page] = await Promise.all([notice(), notice(), post({ action: "confirm", session_id: SESSION })]);
  assertEquals([first.status, second.status, page.status], [200, 200, 200]);
  assertEquals((await notice()).status, 200);
  const confirmation = await (await post({ action: "confirm", session_id: SESSION })).text();

  assertEquals(gelatoOrders.length, 1);
  assertEquals(gelatoOrders[0].orderReferenceId, `EDLD-M-${ORDER}`);
  assertEquals(gelatoOrders[0].items[0].pageCount, 30);
  assert(gelatoOrders[0].items[0].files[0].url.startsWith(`https://db.test/storage/v1/object/sign/merch-print-files/${FILE.path}`));
  assertEquals(expiry, [604800]);
  assertEquals(order.status, "sent");
  assert(!/merch-print-files|token|default\.pdf|Buyer|example\.com/.test(confirmation));
});

Deno.test("no order or payment starts when artwork is not ready, missing, altered or public", options, async () => {
  for (const spoil of [() => { printReady = false; }, () => { ready = false; }, () => { storedBytes = 1; }, () => { bucketPublic = true; }]) {
    reset(); spoil();
    const answer = await post({ action: "pay", ...cart });
    assertEquals([answer.status, (await answer.json()).url ?? null, order, sessionForm], [409, null, null, null]);
  }
});

Deno.test("a paid order is kept for staff when its private file cannot be shared", options, async () => {
  reset();
  await post({ action: "pay", ...cart });
  signFails = true;
  assertEquals((await notice()).status, 200);
  assertEquals([gelatoOrders.length, order.status, order.failure_category], [0, "send_failed", "artwork_missing"]);
});

Deno.test("page sizes are read from the PDF itself, and damaged files are refused", options, async () => {
  const pdf = await PDFDocument.create();
  const pt = (mm: number) => mm * 72 / 25.4;
  pdf.addPage([pt(408.88), pt(206)]).drawText("cover", { font: await pdf.embedFont(StandardFonts.Helvetica) });
  pdf.addPage([pt(206), pt(206)]);
  const pages = await readPdf(await pdf.save());
  assertEquals(pages!.map(p => [Math.round(p.width * 100) / 100, Math.round(p.height * 100) / 100, p.rotated, p.cropped]), [[408.88, 206, false, false], [206, 206, false, false]]);
  assertEquals(await readPdf(new TextEncoder().encode("%PDF-1.7 broken")), null);
});
