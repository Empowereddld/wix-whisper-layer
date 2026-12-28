import { compareWithSite, looksPartial, type SiteChanges, type SiteOption } from "./siteCatalogue.ts";

export type SyncCaller = "admin" | "scheduled" | "unauthorized" | "forbidden";
export type SyncErrorCategory = "provider_auth" | "provider_unavailable" | "partial_catalogue" | "empty_catalogue" | "save_failed";

export class SyncError extends Error {
  constructor(public category: SyncErrorCategory) { super(category); }
}

export type GelatoProductRow = {
  id: string; store_id: string; title: string; handle: string | null; description: string | null;
  status: string | null; image_url: string | null; thumbnail_url: string | null; shop_product_id: string | null;
  tags: string[]; variant_options: { name: string; values: string[] }[];
  variants: { id: string; title: string; product_uid: string | null; shop_variant_id: string | null; connected: boolean; hidden: boolean }[];
  is_ready_to_publish: boolean; published_at: string | null; gelato_updated_at: string | null;
};

type SyncDependencies = {
  authorize: (request: Request) => Promise<SyncCaller>;
  startRun: (trigger: "manual" | "scheduled") => Promise<string | null>;
  fetchProducts: () => Promise<unknown[]>;
  /** Gelato products saved by the last good sync, and every option on the site. */
  savedProductIds: () => Promise<string[]>;
  siteOptions: () => Promise<SiteOption[]>;
  updateSite: (changes: SiteChanges) => Promise<void>;
  saveProducts: (rows: GelatoProductRow[]) => Promise<{ removed: number }>;
  finishRun: (runId: string, result: { status: "succeeded" | "failed"; productCount?: number; removedCount?: number; errorCategory?: SyncErrorCategory }) => Promise<void>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = (value: unknown, max: number) => typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
const httpsUrl = (value: unknown) => { const url = text(value, 2000); return url && url.startsWith("https://") ? url : null; };
const date = (value: unknown) => { const raw = text(value, 40); if (!raw) return null; const parsed = new Date(raw.replace(/([+-]\d{2})(\d{2})$/, "$1:$2")); return isNaN(parsed.getTime()) ? null : parsed.toISOString(); };

// Converts one provider record into the saved shape; anything malformed is dropped, never trusted.
export function mapProduct(raw: unknown): GelatoProductRow | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  const title = text(p.title, 300);
  if (typeof p.id !== "string" || !UUID.test(p.id) || typeof p.storeId !== "string" || !UUID.test(p.storeId) || !title) return null;
  const list = (value: unknown) => Array.isArray(value) ? value : [];
  return {
    id: p.id.toLowerCase(), store_id: p.storeId.toLowerCase(), title: title.replace(/\s+/g, " "),
    handle: (() => { const handle = text(p.handle, 200); return handle && /^[a-z0-9-]+$/.test(handle) ? handle : null; })(),
    description: text(p.description, 20000), status: text(p.status, 40),
    // The provider's own preview links expire within a day, so only the lasting shop image links are saved.
    image_url: httpsUrl(p.externalPreviewUrl), thumbnail_url: httpsUrl(p.externalThumbnailUrl),
    shop_product_id: text(p.externalId, 100),
    tags: list(p.tags).map(tag => text(tag, 100)).filter((tag): tag is string => Boolean(tag)).slice(0, 50),
    variant_options: list(p.productVariantOptions).map(option => {
      const o = (option || {}) as Record<string, unknown>;
      const name = text(o.name, 100);
      return name ? { name, values: list(o.values).map(v => text(v, 100)).filter((v): v is string => Boolean(v)).slice(0, 100) } : null;
    }).filter((option): option is { name: string; values: string[] } => Boolean(option)).slice(0, 10),
    variants: list(p.variants).map(variant => {
      const v = (variant || {}) as Record<string, unknown>;
      const variantTitle = text(v.title, 300);
      if (typeof v.id !== "string" || !UUID.test(v.id) || !variantTitle) return null;
      return { id: v.id.toLowerCase(), title: variantTitle, product_uid: text(v.productUid, 300), shop_variant_id: text(v.externalId, 100), connected: v.connectionStatus === "connected", hidden: v.isHidden === true };
    }).filter((variant): variant is GelatoProductRow["variants"][number] => Boolean(variant)).slice(0, 500),
    is_ready_to_publish: p.isReadyToPublish === true, published_at: date(p.publishedAt), gelato_updated_at: date(p.updatedAt),
  };
}

export function createSyncHandler(deps: SyncDependencies, cors: Record<string, string>) {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
    let runId: string | null = null;
    try {
      const caller = await deps.authorize(request);
      if (caller === "unauthorized") return json({ error: "Sign in required" }, 401);
      if (caller === "forbidden") return json({ error: "Administrator access required" }, 403);
      const raw = await request.text();
      if (raw.length > 1024) return json({ error: "Request too large" }, 400);
      let body;
      try { body = JSON.parse(raw); } catch { return json({ error: "Invalid request" }, 400); }
      if (!body || Array.isArray(body) || typeof body !== "object" || Object.keys(body).some(key => key !== "action") || body.action !== "sync") return json({ error: "Only the sync action is available." }, 400);
      runId = await deps.startRun(caller === "scheduled" ? "scheduled" : "manual");
      if (!runId) return json({ error: "A catalogue sync has just run. Please wait a minute and try again." }, 409);
      const answer = await deps.fetchProducts();
      const rows = answer.map(mapProduct).filter((row): row is GelatoProductRow => Boolean(row));
      // An empty or incomplete answer is treated as a provider problem so a glitch can never wipe the saved catalogue.
      if (!rows.length) throw new SyncError("empty_catalogue");
      if (rows.length !== answer.length) throw new SyncError("partial_catalogue");
      const unique = [...new Map(rows.map(row => [row.id, row])).values()];
      const [saved, options] = await Promise.all([deps.savedProductIds(), deps.siteOptions()]);
      const site = compareWithSite(unique, options);
      const received = new Set(unique.map(row => row.id));
      if (looksPartial(saved.filter(id => !received.has(id)).length, saved.length) || looksPartial(site.close.length, options.filter(o => o.is_active).length)) throw new SyncError("partial_catalogue");
      const { removed } = await deps.saveProducts(unique);
      await deps.updateSite(site);
      await deps.finishRun(runId, { status: "succeeded", productCount: unique.length, removedCount: removed });
      return json({ synced: unique.length, removed, onSite: site.onSite, unplaced: site.unplaced });
    } catch (error) {
      const category: SyncErrorCategory | null = error instanceof SyncError ? error.category : runId ? "save_failed" : null;
      if (runId && category) await deps.finishRun(runId, { status: "failed", errorCategory: category }).catch(() => {});
      return json({ error: "The Gelato catalogue could not be synced. Your saved products were not changed." }, runId ? 502 : 503);
    }
  };
}
