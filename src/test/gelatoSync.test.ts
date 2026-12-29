import { describe, expect, it, vi } from "vitest";
import { createSyncHandler, SyncError, type SyncCaller } from "../../supabase/functions/gelato-sync/handler";
import { checkProducts, judge, type ProductAnswer, type SiteOption } from "../../supabase/functions/gelato-sync/productCheck";

const TOTE = "bag_product_tote";
const BOOK = "photobooks-softcover_pf_200x200-mm-8x8-inch_pt_170-gsm-65lb-coated-silk_cl_4-4_ccl_4-4_bt_glued-left_ct_matt-lamination_prt_1-0_cpt_250-gsm-100-lb-cover-coated-silk_ver";
const mm = (value: number) => ({ value: String(value), measureUnit: "mm" });
const found = (productUid: string, over: Record<string, unknown> = {}): ProductAnswer => ({ kind: "found", product: {
  productUid, attributes: { ProductStatus: "activated" }, isPrintable: true, supportedCountries: [],
  dimensions: { "Text block total width": mm(206), "Text block total height": mm(206) }, validPageCounts: [28, 30, 32, 40], ...over } });
const options: SiteOption[] = [
  { name: "Tote", product_uid: TOTE, page_count: null },
  { name: "Book: English", product_uid: BOOK, page_count: 32 },
  { name: "Book: Welsh", product_uid: BOOK, page_count: 32 },
  { name: "Book: Arabic", product_uid: BOOK, page_count: null },
];

function fixture(caller: SyncCaller = "admin") {
  const deps = {
    authorize: vi.fn(async () => caller), startRun: vi.fn(async () => "run-1" as string | null), siteOptions: vi.fn(async () => options),
    askGelato: vi.fn(async (uid: string) => found(uid)), finishRun: vi.fn(async () => {}),
  };
  const handler = createSyncHandler(deps, { "Access-Control-Allow-Origin": "*" });
  const call = (body: unknown = { action: "sync" }) => handler(new Request("https://example.test", { method: "POST", body: JSON.stringify(body) }));
  return { deps, call };
}

describe("direct Gelato product check", () => {
  it("requires sign-in and an administrator before contacting Gelato", async () => {
    for (const [caller, status] of [["unauthorized", 401], ["forbidden", 403]] as const) {
      const f = fixture(caller);
      expect((await f.call()).status).toBe(status);
      expect(f.deps.startRun).not.toHaveBeenCalled();
      expect(f.deps.askGelato).not.toHaveBeenCalled();
    }
  });
  it("asks once per distinct product code and records a full pass", async () => {
    const f = fixture("scheduled");
    const answer = await (await f.call()).json();
    expect(f.deps.askGelato).toHaveBeenCalledTimes(2);
    expect(f.deps.startRun).toHaveBeenCalledWith("scheduled");
    expect(answer).toMatchObject({ checked: 2, confirmed: 2 });
    expect(answer.results[1]).toEqual({ productUid: BOOK, status: "confirmed", options: ["Book: English", "Book: Welsh", "Book: Arabic"] });
    expect(f.deps.finishRun).toHaveBeenCalledWith("run-1", { status: "succeeded", productCount: 2 });
  });
  it("refuses a second check within the cooldown, other actions and browser-supplied products", async () => {
    const f = fixture();
    expect((await f.call({ action: "order" })).status).toBe(400);
    expect((await f.call({ action: "sync", products: [] })).status).toBe(400);
    expect(f.deps.startRun).not.toHaveBeenCalled();
    f.deps.startRun.mockResolvedValue(null);
    expect((await f.call()).status).toBe(409);
    expect(f.deps.askGelato).not.toHaveBeenCalled();
  });
  it("reports a missing product instead of passing the check", async () => {
    const f = fixture();
    f.deps.askGelato.mockImplementation(async uid => uid === TOTE ? { kind: "missing" } : found(uid));
    const response = await f.call();
    expect(await response.json()).toMatchObject({ checked: 2, confirmed: 1, results: [{ productUid: TOTE, status: "unsupported" }, { status: "confirmed" }] });
    expect(f.deps.finishRun).toHaveBeenCalledWith("run-1", { status: "failed", productCount: 1, errorCategory: "unsupported_products" });
  });
  it("never counts a product Gelato did not answer for as good or as gone", async () => {
    const partly = fixture();
    partly.deps.askGelato.mockImplementation(async uid => uid === TOTE ? { kind: "no_answer" } : found(uid));
    expect(await (await partly.call()).json()).toMatchObject({ confirmed: 1, results: [{ status: "not_checked" }, { status: "confirmed" }] });
    expect(partly.deps.finishRun).toHaveBeenCalledWith("run-1", { status: "failed", productCount: 1, errorCategory: "provider_unavailable" });

    const down = fixture();
    down.deps.askGelato.mockResolvedValue({ kind: "no_answer" });
    expect((await down.call()).status).toBe(502);
    const refused = fixture();
    refused.deps.askGelato.mockRejectedValue(new SyncError("provider_auth"));
    const response = await refused.call();
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain("provider_auth");
    expect(refused.deps.finishRun).toHaveBeenCalledWith("run-1", { status: "failed", errorCategory: "provider_auth" });
  });
  it("checks books against the saved template and the page counts in use", () => {
    expect(judge(BOOK, [32], found(BOOK))).toBe("confirmed");
    expect(judge(BOOK, [34], found(BOOK))).toBe("template_changed");
    expect(judge(BOOK, [32], found(BOOK, { dimensions: { "Text block total width": mm(210), "Text block total height": mm(206) } }))).toBe("template_changed");
    expect(judge("photobooks-unknown", [], found("photobooks-unknown"))).toBe("template_changed");
    expect(judge(TOTE, [], found(TOTE, { attributes: { ProductStatus: "deactivated" } }))).toBe("unsupported");
    expect(judge(TOTE, [], found("another_product"))).toBe("not_checked");
    expect(judge(TOTE, [], { kind: "found", product: null })).toBe("not_checked");
  });
  it("keeps at most four requests open at a time", async () => {
    let open = 0, most = 0;
    const many = Array.from({ length: 15 }, (_, i) => ({ name: `Item ${i}`, product_uid: `bag_${i}`, page_count: null }));
    const results = await checkProducts(many, async uid => { most = Math.max(most, ++open); await new Promise(r => setTimeout(r, 1)); open--; return found(uid); });
    expect(most).toBe(4);
    expect(results.map(r => r.productUid)).toEqual(many.map(o => o.product_uid));
  });
});
