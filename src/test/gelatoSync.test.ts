import { describe, expect, it, vi } from "vitest";
import { createSyncHandler, mapProduct, SyncError, type SyncCaller } from "../../supabase/functions/gelato-sync/handler";

const ID = "9ef029c6-5b3f-4f3a-8f2b-eb7719138137";
const STORE = "80976a11-fb10-4d52-90a0-536a31ec89dc";
const raw = (over: Record<string, unknown> = {}) => ({ id: ID, storeId: STORE, title: "Tote  Bag", handle: "tote-bag", externalId: "123",
  previewUrl: "https://expiring.example/preview?X-Amz-Signature=secret", externalPreviewUrl: "https://cdn.shopify.com/a.webp", status: "active",
  isReadyToPublish: true, updatedAt: "2026-08-12T20:05:55+0000", tags: ["DLD", 5], productVariantOptions: [{ name: "Size", values: ["S", "M"] }],
  variants: [{ id: "157fba55-700b-4817-a0d0-b741c7df1639", title: "Natural", productUid: "bag_x", externalId: "9", connectionStatus: "connected", isHidden: false }, { id: "bad", title: "x" }], ...over });

function fixture(caller: SyncCaller = "admin") {
  const deps = { authorize: vi.fn(async () => caller), startRun: vi.fn(async () => "run-1" as string | null), fetchProducts: vi.fn(async () => [raw()] as unknown[]),
    saveProducts: vi.fn(async () => ({ removed: 0 })), finishRun: vi.fn(async () => {}), updateSite: vi.fn(async (_changes: unknown) => {}),
    savedProductIds: vi.fn(async () => [ID]),
    siteOptions: vi.fn(async () => [{ id: "157fba55-700b-4817-a0d0-b741c7df1639", product_id: ID, product_uid: "bag_x", is_active: true }]) };
  const handler = createSyncHandler(deps, { "Access-Control-Allow-Origin": "*" });
  const call = (body: unknown = { action: "sync" }) => handler(new Request("https://example.test", { method: "POST", body: JSON.stringify(body) }));
  return { deps, call };
}

describe("Gelato catalogue sync", () => {
  it("requires sign-in and an administrator before contacting Gelato", async () => {
    for (const [caller, status] of [["unauthorized", 401], ["forbidden", 403]] as const) {
      const f = fixture(caller);
      expect((await f.call()).status).toBe(status);
      expect(f.deps.startRun).not.toHaveBeenCalled();
      expect(f.deps.fetchProducts).not.toHaveBeenCalled();
    }
  });
  it("saves products for an administrator's manual sync", async () => {
    const f = fixture();
    const response = await f.call();
    expect(await response.json()).toEqual({ synced: 1, removed: 0, onSite: 1, unplaced: [] });
    expect(f.deps.startRun).toHaveBeenCalledWith("manual");
    expect(f.deps.finishRun).toHaveBeenCalledWith("run-1", { status: "succeeded", productCount: 1, removedCount: 0 });
  });
  it("records the weekly schedule as its own trigger", async () => {
    const f = fixture("scheduled");
    expect((await f.call()).status).toBe(200);
    expect(f.deps.startRun).toHaveBeenCalledWith("scheduled");
  });
  it("refuses a second sync within the cooldown without calling Gelato", async () => {
    const f = fixture();
    f.deps.startRun.mockResolvedValue(null);
    expect((await f.call()).status).toBe(409);
    expect(f.deps.fetchProducts).not.toHaveBeenCalled();
  });
  it("rejects other actions and browser-supplied product data", async () => {
    const f = fixture();
    expect((await f.call({ action: "order" })).status).toBe(400);
    expect((await f.call({ action: "sync", products: [raw()] })).status).toBe(400);
    expect(f.deps.startRun).not.toHaveBeenCalled();
  });
  it("keeps the saved catalogue when Gelato fails or returns nothing, without echoing provider details", async () => {
    const down = fixture();
    down.deps.fetchProducts.mockRejectedValue(new SyncError("provider_unavailable"));
    const response = await down.call();
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain("provider_unavailable");
    expect(down.deps.saveProducts).not.toHaveBeenCalled();
    expect(down.deps.finishRun).toHaveBeenCalledWith("run-1", { status: "failed", errorCategory: "provider_unavailable" });
    const empty = fixture();
    empty.deps.fetchProducts.mockResolvedValue([]);
    expect((await empty.call()).status).toBe(502);
    expect(empty.deps.saveProducts).not.toHaveBeenCalled();
    expect(empty.deps.finishRun).toHaveBeenCalledWith("run-1", { status: "failed", errorCategory: "empty_catalogue" });
  });
  it("changes nothing when Gelato's answer is incomplete", async () => {
    const broken = fixture();
    broken.deps.fetchProducts.mockResolvedValue([raw(), { id: "half a record" }]);
    const short = fixture();
    short.deps.savedProductIds.mockResolvedValue([ID, "a", "b", "c", "d"]);
    for (const f of [broken, short]) {
      expect((await f.call()).status).toBe(502);
      expect(f.deps.saveProducts).not.toHaveBeenCalled();
      expect(f.deps.updateSite).not.toHaveBeenCalled();
      expect(f.deps.finishRun).toHaveBeenCalledWith("run-1", { status: "failed", errorCategory: "partial_catalogue" });
    }
  });
  it("saves only lasting image links and well-formed variants", () => {
    const row = mapProduct(raw())!;
    expect(row.image_url).toBe("https://cdn.shopify.com/a.webp");
    expect(JSON.stringify(row)).not.toContain("X-Amz-Signature");
    expect(row.title).toBe("Tote Bag");
    expect(row.tags).toEqual(["DLD"]);
    expect(row.variants).toEqual([{ id: "157fba55-700b-4817-a0d0-b741c7df1639", title: "Natural", product_uid: "bag_x", shop_variant_id: "9", connected: true, hidden: false }]);
    expect(row.gelato_updated_at).toBe("2026-08-12T20:05:55.000Z");
    expect(mapProduct(raw({ id: "not-an-id" }))).toBeNull();
    expect(mapProduct(raw({ externalPreviewUrl: "javascript:alert(1)" }))!.image_url).toBeNull();
  });
});
