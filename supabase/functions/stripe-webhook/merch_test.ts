// Runs the real checkout and payment-notice code offline: every network call goes to the fake services below.
// deno test --no-lock --node-modules-dir=none --allow-env --deny-net --cached-only supabase/functions/stripe-webhook/merch_test.ts
// deno-lint-ignore-file no-explicit-any
import { assert, assertEquals } from "jsr:@std/assert@1";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { PDFDocument, StandardFonts } from "npm:pdf-lib@1.17.1";
import { lowestPpi, readPdf } from "../merch-artwork/pdf.ts";
import { BOOK_SET } from "../_shared/merchBundles.ts";

const VARIANT = "0354d006-bbc7-4581-a319-dca07d19f5cb", ORDER = "11111111-1111-4111-8111-111111111111", SESSION = "cs_test_1234567890";
const BOOK = "photobooks-softcover_test", SECRET = "whsec_offline";
const FILE = { type: "default", path: `${VARIANT}/${"a".repeat(64)}/default.pdf`, sha256: "a".repeat(64), bytes: 1234 };
for (const [key, value] of Object.entries({ SUPABASE_URL: "https://db.test", SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "service", STRIPE_SECRET_KEY: "sk_test_offline", STRIPE_WEBHOOK_SECRET: SECRET, GELATO_API_KEY: "offline", CRON_SECRET: "offline" })) Deno.env.set(key, value);

const TOTE = "bag_product_bsc_tote-bag_bqa_clc_bsi_std-t_bco_natural_bpr_4-0", SHIRT = "apparel_product_gca_t-shirt_gsc_crewneck_gcu_kids_gqa_classic_gsi_l_gco_white_gpr_4-4_gildan_5000b";
const BACK = { ...FILE, type: "back", path: `${VARIANT}/${"b".repeat(64)}/back.pdf`, sha256: "b".repeat(64) };
let uid = BOOK, pageCount: number | null = 30, files = [FILE];
let ready = true, bucketPublic = false, storedBytes = 1234, printReady = true, signFails = false;
let order: any = null, sessionForm: URLSearchParams | null = null, gelatoOrders: any[] = [], quotes: any[] = [];
let expiry: number[] = [];
/** When set, replaces the single option above. */
let catalogue: any[] | null = null, storageCalls = 0, refuseOrder = false, foundOrders: any[] = [];
const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
const paidSession = () => ({ id: SESSION, object: "checkout.session", mode: "payment", status: "complete", payment_status: "paid", currency: order.currency.toLowerCase(), amount_total: order.total_amount, metadata: { kind: "merch", order_id: ORDER }, payment_intent: "pi_1" });

globalThis.fetch = async (input: any, init?: RequestInit) => {
  const request = new Request(input, init);
  const url = new URL(request.url), at = `${request.method} ${url.host}${url.pathname}`;
  const text = request.body ? await request.text() : "";
  if (at === "POST order.gelatoapis.com/v4/orders:quote") { quotes.push(JSON.parse(text)); return reply({ quotes: [{ shipmentMethods: [{ shipmentMethodUid: "ground", type: "normal", price: 6.99, currency: quotes.at(-1).currency }] }] }); }
  if (url.pathname.startsWith("/storage/")) storageCalls++;
  if (at === "POST order.gelatoapis.com/v4/orders:search") return reply({ orders: foundOrders });
  if (at === "GET db.test/auth/v1/user") return reply({ id: "admin-1", aud: "authenticated" });
  if (at === "POST db.test/rest/v1/rpc/has_role") return reply(true);
  if (at === "POST order.gelatoapis.com/v4/orders" && refuseOrder) return reply({ code: "invalid" }, 400);
  if (at === "POST order.gelatoapis.com/v4/orders") { gelatoOrders.push(JSON.parse(text)); return reply({ id: "gelato-1", orderType: "order", fulfillmentStatus: "created" }); }
  if (at === "POST api.stripe.com/v1/checkout/sessions") { sessionForm = new URLSearchParams(text); return reply({ id: SESSION, url: "https://checkout.stripe.com/c/pay" }); }
  if (at === `GET api.stripe.com/v1/checkout/sessions/${SESSION}`) return reply(paidSession());
  if (at === "GET db.test/storage/v1/bucket/merch-print-files") return reply({ id: "merch-print-files", public: bucketPublic });
  if (at.startsWith("GET db.test/storage/v1/object/info/")) return ready ? reply({ id: "f", name: FILE.path, size: storedBytes }) : reply({ message: "not found" }, 404);
  if (at.startsWith("POST db.test/storage/v1/object/sign/merch-print-files/")) { expiry.push(JSON.parse(text).expiresIn); return signFails ? reply({ message: "no" }, 400) : reply({ signedURL: `${url.pathname.replace("/storage/v1", "")}?token=private` }); }
  if (at === "GET db.test/rest/v1/merch_variants") return reply(catalogue?.filter(v => url.searchParams.get("id")!.includes(v.id)) ?? [{ id: VARIANT, product_id: "p", title: "English / Paperback", product_uid: uid, print_ready: printReady, prices: { US: { amount: 1400, currency: "USD" } }, merch_products: { title: "Theatre", is_active: true }, merch_variant_files: { product_uid: uid, page_count: pageCount, files } }]);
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
const reset = () => { uid = BOOK; pageCount = 30; files = [FILE]; ready = printReady = true; bucketPublic = signFails = false; storedBytes = 1234; order = sessionForm = null; gelatoOrders = []; quotes = []; expiry = []; catalogue = null; storageCalls = 0; refuseOrder = false; foundOrders = []; };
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

Deno.test("a paid tote or two-sided shirt reaches Gelato once with each side labelled and no page count", options, async () => {
  for (const [product, sides] of [[TOTE, [FILE]], [SHIRT, [FILE, BACK]]] as const) {
    reset(); uid = product; pageCount = null; files = [...sides];
    assertEquals((await post({ action: "pay", ...cart })).status, 200);
    const answers = await Promise.all([notice(), notice(), post({ action: "confirm", session_id: SESSION })]);
    assertEquals(answers.map(a => a.status), [200, 200, 200]);
    assertEquals((await notice()).status, 200);
    assertEquals([gelatoOrders.length, order.status], [1, "sent"]);
    const [item] = gelatoOrders[0].items;
    assertEquals([item.productUid, "pageCount" in item, item.files.length], [product, false, sides.length]);
    sides.forEach((side, i) => { assertEquals(item.files[i].type, side.type); assert(item.files[i].url.includes(side.path)); });
  }
});

// The 23 options that print from a design saved in Gelato: seven Book 1 editions in two bindings, eight shirts, one bottle.
const PAPER = "_pt_170-gsm-65lb-coated-silk_cl_4-4_ccl_4-4_bt_glued-left_ct_matt-lamination_prt_1-0_cpt_";
const PAPERBACK = `photobooks-softcover_pf_200x200-mm-8x8-inch${PAPER}250-gsm-100-lb-cover-coated-silk_ver`;
const HARDCOVER = `photobooks-hardcover_pf_200x200-mm-8x8-inch${PAPER}130-gsm-65-lb-cover-coated-silk_ver`;
const BOTTLE = "bottle_product_bsz_17-oz_bmat_stainless-steel-white_cl_4-0";
const DESIGNED = [
  ...["English", "French", "Spanish", "Welsh", "Chinese", "Czech", "Jamaican Creole"].flatMap(name => [[`${name} / Paperback`, PAPERBACK], [`${name} / Hardcover`, HARDCOVER]]),
  ...["ash", "white"].flatMap(colour => ["s", "m", "l", "xl"].map(size => [`${colour} ${size}`, `apparel_product_gca_t-shirt_gsc_crewneck_gcu_kids_gqa_classic_gsi_${size}_gco_${colour}_gpr_4-4_gildan_5000b`])),
  ["Bottle", BOTTLE],
].map(([title, product_uid], i) => {
  const n = String(i + 1).padStart(12, "0"), page_count = product_uid.startsWith("photobooks-") ? 32 : null;
  return { id: `22222222-2222-4222-8222-${n}`, product_id: "p", title, product_uid, print_ready: true, prices: { US: { amount: 1400, currency: "USD" } }, merch_products: { title, is_active: true },
    merch_variant_files: { product_uid, page_count, files: [] as unknown[], design_id: `33333333-3333-4333-8333-${n}` as string } };
});
const buy = (items: { id: string }[], action = "pay", extra = {}) => post({ action, ...cart, items: items.map(v => ({ variantId: v.id, quantity: 1, ...extra })) });

for (const option of DESIGNED) Deno.test(`design-backed ${option.title}: one paid order, sent once, by design and product code only`, options, async () => {
  reset(); catalogue = [structuredClone(option)];
  const saved = option.merch_variant_files;
  assertEquals((await buy([option])).status, 200);
  assertEquals(gelatoOrders.length, 0);
  assertEquals("designId" in quotes[0].products[0], false);
  assert(!sessionForm!.toString().includes(saved.design_id));
  // The design changes and the option is paused after payment starts: this order keeps what was paid for.
  catalogue[0].print_ready = false; catalogue[0].merch_variant_files.design_id = "44444444-4444-4444-8444-444444444444";
  await Promise.all([notice(), notice(), post({ action: "confirm", session_id: SESSION })]);
  await notice();
  const page = await (await post({ action: "confirm", session_id: SESSION })).text();
  assertEquals([gelatoOrders.length, order.status, storageCalls], [1, "sent", 0]);
  assertEquals(gelatoOrders[0].items, [{ itemReferenceId: "0", productUid: option.product_uid, designId: saved.design_id, quantity: 1, ...(saved.page_count ? { pageCount: 32 } : {}) }]);
  assert(!page.includes(saved.design_id));
});

Deno.test("a mixed cart sends designs and private files together, each its own way", options, async () => {
  reset();
  const filed = { ...structuredClone(DESIGNED[0]), id: VARIANT, title: "Tote", product_uid: TOTE, merch_variant_files: { product_uid: TOTE, page_count: null, files: [FILE], design_id: null } };
  for (const group of [DESIGNED.slice(0, 19), DESIGNED.slice(19)]) {
    reset(); catalogue = [filed, ...structuredClone(group)];
    assertEquals((await buy([filed, ...group])).status, 200);
    assertEquals((await notice()).status, 200);
    const items = gelatoOrders[0].items;
    assertEquals([gelatoOrders.length, items.length, expiry.length], [1, group.length + 1, 1]);
    assertEquals(["designId" in items[0], items[0].files.length, items[0].files[0].type], [false, 1, "default"]);
    assertEquals(items.slice(1).map((i: any) => [i.productUid, i.designId, i.pageCount ?? null, "files" in i, "fileUrl" in i, "storeProductVariantId" in i]),
      group.map(v => [v.product_uid, v.merch_variant_files.design_id, v.merch_variant_files.page_count, false, false, false]));
  }
});

Deno.test("held, paused, mismatched or malformed designs can never be quoted or paid for", options, async () => {
  const wrong: ((v: any) => void)[] = [
    v => { v.print_ready = false; }, v => { v.product_uid = HARDCOVER; }, v => { v.merch_variant_files = null; }, v => { v.merch_variant_files.design_id = null; },
    v => { v.merch_variant_files.design_id = "not-a-design"; }, v => { v.merch_variant_files.files = [FILE]; }, v => { v.merch_variant_files.page_count = null; },
    v => { v.merch_variant_files.page_count = 33; }, v => { v.product_uid = v.merch_variant_files.product_uid = `${PAPERBACK}x`; },
  ];
  for (const spoil of wrong) for (const action of ["quote", "pay"]) {
    reset(); catalogue = [structuredClone(DESIGNED[0]), structuredClone(DESIGNED[1])]; spoil(catalogue[0]);
    assertEquals([(await buy(DESIGNED.slice(0, 2), action)).status, order, sessionForm, quotes.length], [409, null, null, 0]);
  }
  reset(); catalogue = [structuredClone(DESIGNED[22])]; catalogue[0].merch_variant_files.page_count = 32;
  assertEquals((await buy([DESIGNED[22]])).status, 409);
});

Deno.test("a design, product code, file or price sent by the browser is never used", options, async () => {
  reset(); catalogue = [structuredClone(DESIGNED[0])];
  const forged = { designId: "55555555-5555-4555-8555-555555555555", design_id: "55555555-5555-4555-8555-555555555555", productUid: BOTTLE, files: [{ type: "default", url: "https://evil.test/a.pdf" }], pageCount: 200, unitAmount: 1, artwork: { designId: "x" } };
  assertEquals((await buy([DESIGNED[0]], "pay", forged)).status, 200);
  await notice();
  assertEquals(gelatoOrders[0].items, [{ itemReferenceId: "0", productUid: PAPERBACK, designId: DESIGNED[0].merch_variant_files.design_id, quantity: 1, pageCount: 32 }]);
  assertEquals(order.items[0].unitAmount, 1400);
  reset(); catalogue = [structuredClone(DESIGNED[0])];
  assertEquals([(await post({ action: "pay", ...cart, designId: forged.designId })).status, order], [400, null]);
});

Deno.test("a refused design order waits for staff, and a resend looks for the first order before sending again", options, async () => {
  const resend = () => checkout(new Request("https://x.test", { method: "POST", headers: { Authorization: "Bearer staff" }, body: JSON.stringify({ action: "send", order_id: ORDER }) }));
  for (const alreadyThere of [false, true]) {
    reset(); catalogue = [structuredClone(DESIGNED[0])];
    await buy([DESIGNED[0]]);
    refuseOrder = true; await notice(); refuseOrder = false;
    assertEquals([order.status, order.failure_category, gelatoOrders.length], ["send_failed", "gelato_refused", 0]);
    if (alreadyThere) foundOrders = [{ id: "gelato-1", orderReferenceId: `EDLD-M-${ORDER}`, orderType: "order", fulfillmentStatus: "created" }];
    assertEquals([(await resend()).status, order.status, gelatoOrders.length], [200, "sent", alreadyThere ? 0 : 1]);
    if (!alreadyThere) assertEquals(gelatoOrders[0].items[0].designId, DESIGNED[0].merch_variant_files.design_id);
    assertEquals((await resend()).status, 409);
  }
});

// The five-book set: CA$84.95 for one English paperback of each book, sold in Canada only.
const GUIDE_PAPERBACK = `photobooks-softcover_pf_210x280-mm-8x11-inch${PAPER}250-gsm-100-lb-cover-coated-silk_ver`;
const SET_DESIGN = "33333333-3333-4333-8333-999999999999";
const setFile = (id: string) => ({ type: "default", path: `${id}/${"c".repeat(64)}/default.pdf`, sha256: "c".repeat(64), bytes: 1234 });
const SET_BOOKS = BOOK_SET.contents.map((id, i) => {
  const product_uid = i === 4 ? GUIDE_PAPERBACK : PAPERBACK;
  return { id, product_id: `p${i}`, title: "English / Paperback", product_uid, print_ready: true, prices: { CA: { amount: 1899, currency: "CAD" }, US: { amount: 1400, currency: "USD" } }, merch_products: { title: `Book ${i + 1}`, is_active: true },
    merch_variant_files: { product_uid, page_count: [32, 32, 32, 40, 30][i], files: i ? [setFile(id)] : [] as unknown[], design_id: i ? null : SET_DESIGN } };
});
const canada = { firstName: "Test", lastName: "Reader", email: "test@example.invalid", addressLine1: "65 Harwood Avenue South", city: "Ajax", state: "ON", postCode: "L1S 2H9", country: "CA" };
const buySet = (items: [string, number][], action = "pay", extra = {}) => post({ action, region: "CA", address: canada, items: items.map(([variantId, quantity]) => ({ variantId, quantity, ...extra })) });
const resetSet = () => { reset(); catalogue = structuredClone(SET_BOOKS); };
const expected = (quantities: number[]) => SET_BOOKS.map((v, i) => ({ itemReferenceId: String(i), productUid: v.product_uid, pageCount: v.merch_variant_files.page_count, quantity: quantities[i] }));

Deno.test("one set costs CA$84.95 plus one shipping charge and prints each book once, however often payment is reported", options, async () => {
  resetSet();
  assertEquals(await (await buySet([[BOOK_SET.id, 1]], "quote")).json(), { currency: "CAD", subtotal: 8495, shipping: 699, total: 9194, delivery: { minDays: null, maxDays: null } });
  assertEquals((await buySet([[BOOK_SET.id, 1]])).status, 200);
  assertEquals(quotes[1].products.map((p: any) => ({ ...p })), expected([1, 1, 1, 1, 1]));
  const line = (i: number, key: string) => sessionForm!.get(`line_items[${i}]${key}`);
  assertEquals([line(0, "[quantity]"), line(0, "[price_data][unit_amount]"), line(0, "[price_data][currency]"), line(1, "[price_data][unit_amount]"), line(2, "[quantity]")], ["1", "8495", "cad", "699", null]);
  assertEquals([order.subtotal_amount, order.shipping_amount, order.total_amount, order.items.length], [8495, 699, 9194, 1]);
  // Artwork replaced and a book paused after payment starts: the paid set still prints what was pinned.
  for (const v of catalogue!) { v.print_ready = false; v.merch_variant_files = { ...v.merch_variant_files, files: [], design_id: null, page_count: 28 }; }
  await Promise.all([notice(), notice(), buySetConfirm()]);
  await notice();
  const page = await (await buySetConfirm()).json();
  assertEquals([gelatoOrders.length, order.status, gelatoOrders[0].currency, gelatoOrders[0].orderType], [1, "sent", "CAD", "order"]);
  assertEquals(gelatoOrders[0].items.map(({ designId: _d, files: _f, ...rest }: any) => rest), expected([1, 1, 1, 1, 1]));
  assertEquals(gelatoOrders[0].items.map((i: any) => [i.designId ?? null, i.files?.length ?? 0]), [[SET_DESIGN, 0], [null, 1], [null, 1], [null, 1], [null, 1]]);
  BOOK_SET.contents.slice(1).forEach((id, i) => assert(gelatoOrders[0].items[i + 1].files[0].url.includes(`/${setFile(id).path}?`)));
  assertEquals(page.order.items, [{ title: BOOK_SET.title, variantTitle: "English / Paperback", quantity: 1, includes: ["Book 1", "Book 2", "Book 3", "Book 4", "Book 5"] }]);
});
const buySetConfirm = () => post({ action: "confirm", session_id: SESSION });

Deno.test("sets, copies of the same books and other items keep their own prices and every copy", options, async () => {
  const TOTE_ID = "66666666-6666-4666-8666-666666666666";
  const tote = { ...structuredClone(DESIGNED[0]), id: TOTE_ID, title: "Tote", product_uid: TOTE, prices: { CA: { amount: 2599, currency: "CAD" } }, merch_variant_files: { product_uid: TOTE, page_count: null, files: [setFile(TOTE_ID)], design_id: null } };
  resetSet(); catalogue!.push(tote);
  // Single copies come before and after the set in the cart.
  assertEquals((await buySet([[BOOK_SET.contents[1], 2], [BOOK_SET.id, 3], [BOOK_SET.contents[0], 1], [TOTE_ID, 1]])).status, 200);
  assertEquals([order.subtotal_amount, order.shipping_amount], [2 * 1899 + 3 * 8495 + 1899 + 2599, 699]);
  await notice(); await notice();
  assertEquals(gelatoOrders.length, 1);
  const byProduct = gelatoOrders[0].items.map((i: any) => [i.designId ?? i.files[0].url.match(/merch-print-files\/([^/]+)/)[1], i.quantity, i.pageCount ?? null]);
  const [, b2, b3, b4, guide] = BOOK_SET.contents;
  assertEquals(byProduct, [[b2, 5, 32], [SET_DESIGN, 4, 32], [b3, 3, 32], [b4, 3, 40], [guide, 3, 30], [TOTE_ID, 1, null]]);
  assertEquals(quotes[0].products.map((p: any) => p.quantity), [5, 4, 3, 3, 3, 1]);
});

Deno.test("five single books get no automatic discount", options, async () => {
  resetSet();
  assertEquals((await (await buySet(BOOK_SET.contents.map(id => [id, 1]), "quote")).json()).subtotal, 9495);
});

Deno.test("a set cannot be bought outside Canada, at another price, past the limit or with a book unavailable", options, async () => {
  const refused = async (answer: Promise<Response>, status: number) => { const r = await answer; assertEquals([r.status, order, sessionForm, quotes.length], [status, null, null, 0]); };
  for (const action of ["quote", "pay"]) {
    resetSet(); await refused(post({ action, ...cart, items: [{ variantId: BOOK_SET.id, quantity: 1 }] }), 409); // United States
    resetSet(); await refused(post({ action, region: "constructor", address: canada, items: [{ variantId: BOOK_SET.id, quantity: 1 }] }), 400);
    resetSet(); await refused(post({ action, region: "CA", address: { ...canada, country: "US" }, items: [{ variantId: BOOK_SET.id, quantity: 1 }] }), 400);
    for (const items of [[[BOOK_SET.id, 11]], [[BOOK_SET.id, 6], [BOOK_SET.id, 5]], [[BOOK_SET.id, 9], [BOOK_SET.contents[2], 2]], [[BOOK_SET.id, 0]], [[BOOK_SET.id, -1]], [[BOOK_SET.id, 1.5]]] as [string, number][][]) {
      resetSet(); await refused(buySet(items, action), 400);
    }
    for (let i = 0; i < 5; i++) {
      resetSet(); catalogue![i].print_ready = false; await refused(buySet([[BOOK_SET.id, 1]], action), 409); // paused
      resetSet(); catalogue!.splice(i, 1); await refused(buySet([[BOOK_SET.id, 1]], action), 409); // switched off
    }
  }
  resetSet(); ready = false; await refused(buySet([[BOOK_SET.id, 1]]), 409);
  resetSet();
  assertEquals((await buySet([[BOOK_SET.id, 10]], "pay", { price: 1, unitAmount: 1, contents: [], productUid: TOTE })).status, 200);
  assertEquals([order.subtotal_amount, order.items[0].contents.length], [84950, 5]);
});

Deno.test("a refused set order can be resent once with the same books", options, async () => {
  const resend = () => checkout(new Request("https://x.test", { method: "POST", headers: { Authorization: "Bearer staff" }, body: JSON.stringify({ action: "send", order_id: ORDER }) }));
  resetSet(); await buySet([[BOOK_SET.id, 2]]);
  refuseOrder = true; await notice(); refuseOrder = false;
  assertEquals([order.status, gelatoOrders.length], ["send_failed", 0]);
  assertEquals([(await resend()).status, order.status], [200, "sent"]);
  assertEquals([gelatoOrders[0].orderReferenceId, gelatoOrders[0].items.map((i: any) => i.quantity)], [`EDLD-M-${ORDER}`, [2, 2, 2, 2, 2]]);
  assertEquals([(await resend()).status, gelatoOrders.length], [409, 1]);
});

Deno.test("a two-sided shirt with a missing or repeated side cannot be paid for", options, async () => {
  for (const wrong of [[FILE], [BACK], [FILE, FILE]]) {
    reset(); uid = SHIRT; pageCount = null; files = wrong;
    assertEquals([(await post({ action: "pay", ...cart })).status, order, sessionForm], [409, null, null]);
  }
});

Deno.test("picture resolution is measured at print size", options, async () => {
  const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), c => c.charCodeAt(0));
  const at = async (points: number) => {
    const pdf = await PDFDocument.create();
    pdf.addPage([720, 720]).drawImage(await pdf.embedPng(png), { width: points, height: points });
    return lowestPpi(await pdf.save());
  };
  assertEquals([await at(0.24), await at(0.72)].map(n => Math.round(n!)), [300, 100]);
  const blank = await PDFDocument.create(); blank.addPage([720, 720]);
  assertEquals(await lowestPpi(await blank.save()), null);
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
